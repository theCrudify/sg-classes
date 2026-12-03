# Decisions

Each decision is enforced in code and covered by a test; the scenario numbers refer to [docs/SPEC.md Part E](docs/SPEC.md#part-e--acceptance-tests-and-definition-of-done).

## Open decisions from the brief

### D1 — Invoice amount and how hours are counted

- **Chosen**: invoice = package hours × the class's student rate at issue time, both snapshotted on the invoice (`CHECK amount = hours × rate_snapshot`). Hours start counting at payment (`activated_at`). Every lesson that ends and is not cancelled or voided debits its full duration from every enrollment active at its start, `min(duration, balance)`, through an append-only `hour_ledger`. Settlement runs at the start of every request that reads balances, before a payment posts, and on a daily cron that only tidies statuses.
- **Rejected**: attendance-based debits. They need attendance to be recorded before billing is right, and make margin unpredictable; the seat was reserved and the tutor is paid either way.
- **Proof**: scenarios 15, 20, 22, 31; pgTAP `03_enrollments` (balance never negative, ledger append-only).

### D2 — Admin edits a class that already has paying students

- **Chosen**: student rate and package size apply to new invoices only; tutor rate applies to lessons that start after the change (past lessons keep their snapshot); capacity cannot go below seats taken; a tutor change moves future lessons in the same transaction and is refused with the clashing lessons listed. Every edit has an impact preview that runs the same plan as the save, and is audit-logged.
- **Rejected**: re-pricing open invoices (students would see a price change after agreeing to it) and silently dropping students when capacity shrinks.
- **Proof**: scenarios 16, 18, 19, 24.

### D3 — Out of hours, seat holds and cancellations

- **Chosen**: below `low_balance_minutes` (180) a top-up invoice is issued once; at 0 the enrollment is `exhausted` with a 7-day seat hold, upcoming lessons hidden; then `ended`. An unpaid first invoice holds the seat for 48 h, then is voided. Cancel (before start, tutor or admin, reason required) costs nothing; void (after end, admin) writes reversals. A month whose logbook is submitted or approved is locked for scheduling. Tutors may backfill past lessons while the month is a draft.
- **Rejected**: letting balances go negative and invoicing arrears (unpaid lessons are what the business wants to stop).
- **Proof**: scenarios 3, 15, 20, 21, 22, 25; pgTAP `04_lessons`.

### D4 — Admin finds a problem in a submitted logbook

- **Chosen**: _Request changes_ with a required note and optional notes per entry; the tutor edits and resubmits. Admins never edit the tutor's text. `draft → submitted → (changes_requested → submitted)* → approved`; approved is terminal and read-only by trigger. A month can be submitted only after it ends in WIB.
- **Rejected**: admins editing entries directly (authorship becomes unclear for parents reading the logbook).
- **Proof**: scenarios 9, 10, 11, 12, 29, and the request-changes integration test.

### D5 — How an invoice becomes Paid

- **Chosen**: only an admin marks it paid with a method and reference (simulated, no gateway). A student can press _I've paid_ with a transfer reference, which only puts it in the admin's queue. _Revert_ is admin-only, needs a reason and is allowed only while none of that package was used; otherwise a refund is the path. Unpaid invoices can be voided with a reason. Numbers `INV-YYYY-NNNNN` come from a sequence and are never reused. Each payment of an invoice is a ledger _posting_, so a reverted invoice can be paid again without double credit.
- **Rejected**: students marking their own invoice paid; reverting after hours were used (it would erase consumed hours).
- **Proof**: scenarios 17, 23, and the claim / void / pay-twice tests.

### D6–D9

- **D6 Catalog**: students see name, description, tutor name, package hours, price and seats left only; schedule, roster and logbooks stay hidden until payment (scenario 13 deep-scans responses).
- **D7 One logbook per class**: every student reads the same logbook, so the entry form reminds tutors to describe the group. The brief names parents as readers but asks for no parent accounts, so parents read through their child's login.
- **D8 Archive**: only with no live enrollment and no upcoming lesson (scenario 26); archived classes leave the catalog and are read-only.
- **D9 Lesson length**: 30–240 minutes in 15-minute steps (settings), so debits are whole minutes and earnings whole rupiah for rates divisible by 4. A deliberate rule, not a brief requirement.

## Improvements

### I1 — Hours ledger and automatic top-up

- **Pain point**: "The admin cannot easily tell how many hours each student has left."
- **Who it helps**: the admin (hours per student on one page, low-hours list on the dashboard), students (a bar and every debit tied to a lesson), the business (top-ups go out before hours run out).
- **Design**: append-only ledger with unique keys per (enrollment, lesson, kind) and (invoice, kind, posting); settlement is one set-based statement per lesson under an advisory lock.
- **Edge cases**: lessons before activation never debit; a payment settles the class first so a new package never pays for lessons held while the student had no hours; void restores hours and reactivates an exhausted student.
- **Why over alternatives**: a counter column cannot explain itself; a ledger is traceable.
- **Left out so far**: package sizes per class, refunds, attendance and notifications are phases 14–15 (see _Next steps_).

### I2 — Tutor earnings statement

- **Pain point**: "Tutors ask the admin every month what they will be paid."
- **Design**: every lesson of the month with its status (upcoming, needs entry, awaiting approval, approved), the projected amount until approval, and monthly and all-time totals. The admin previews the exact lines approval posts (one function behind both).
- **Left out so far**: payouts with withholding and PDF payslips (phase 16).

### I3 — Class profitability and break-even guard

- **Pain point**: "The admin cannot tell whether a class is profitable."
- **Design**: margin exactly as the brief defines it (paid invoices − approved earnings) beside an _earned_ margin (hours consumed × rate − earnings) so prepaid hours are not mistaken for profit; break-even seats and an explicit confirmation when a class loses money even when full.
- **Left out so far**: overhead allocation, forecast and trend charts (phase 17).

## One repo, two apps

One clone, one history and one README for reviewers, but `api/` and `web/` build, test and deploy separately and share only HTTP plus `api/openapi.json`. A monolith would let UI code reach the database; two repos would split the history the brief asks to read.

## Hosts

Supabase (Postgres + Auth, Singapore) and two Vercel projects in `sin1`, closest to users in WIB. Serverless means no always-on process, so correctness lives in request-time settlement and the cron only tidies.

## Deviations from the spec (and why)

- **Prisma instead of raw `pg`** (decided by the human; the brief does not constrain the data layer). SQL migrations stay the source of truth; `schema.prisma` is introspected, never migrated.
- **Hosted Supabase and deploy deferred**: this machine has no Docker, so development used a local Postgres for SQL and the Supabase CLI stack in CI for auth, pgTAP, integration and end-to-end tests.
- **Build order**: API phases 10–11 ran before web phases 7–8 so the web types were generated once from a complete contract.
- **Unit of work across modules**: a workflow's transaction binds the repositories it needs (e.g. enrollment + invoice + audit), so one module's service can write another module's table inside the same transaction.
- **Extra invariants**: non-negative balance and append-only ledger/audit triggers; an `INVOICE_NOT_PAID` code for reverting an unpaid invoice.
- **`config.jsonc`**: the current Supabase CLI writes JSONC instead of `config.toml`; sign-ups are off there.

## Next steps (another day)

Phases 14–18 of the plan: package sizes and attendance, refunds as credit notes with account credit, notification outbox (in-app, email, WhatsApp), payouts and PDF payslips, overhead/forecast/trends, admin-created accounts, reschedule and substitute tutor, hour adjustments, PDF invoices; then deploy to hosted Supabase and Vercel. Also linked parent accounts (D7).
