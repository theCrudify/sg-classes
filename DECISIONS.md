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

### D10 — Accounts, corrections and documents

- **Chosen**: no self sign-up; admins create tutor and student accounts through the Supabase Admin API with a one-time password that must be changed at first sign-in, and deactivate accounts (sign-in banned at the provider, API refuses the profile at once, history kept). Disputes are a signed hour adjustment with a required reason, a ledger row like any other, capped at one lesson (`lesson_max_minutes`, 4 h by default) and never below the hours left: it corrects a lesson, while anything larger is a refund or a new invoice (`422 ADJUSTMENT_TOO_LARGE`; the dialog shows and enforces the range). Students download their invoices, receipts and credit notes as PDFs.
- **Rejected**: editing balances or invoices by hand (nothing would explain the change later).
- **Proof**: scenarios 46, 47, 48.

## Improvements

### I1 — Hours ledger, flexible packages, refunds, attendance and reminders

- **Pain point**: "The admin cannot easily tell how many hours each student has left."
- **Who it helps**: the admin (hours per student on one page, low-hours list on the dashboard), students (a bar and every debit tied to a lesson), the business (top-ups go out before hours run out).
- **Design**: append-only ledger with unique keys per (enrollment, lesson, kind) and (invoice, kind, posting); settlement is one set-based statement per lesson under an advisory lock.
- **Edge cases**: lessons before activation never debit; a payment settles the class first so a new package never pays for lessons held while the student had no hours; void restores hours and reactivates an exhausted student.
- **Why over alternatives**: a counter column cannot explain itself; a ledger is traceable.
- **Also built (phases 14–15)**: package sizes per class picked on enroll and top-up (`PACKAGE_NOT_OFFERED`); attendance per student per lesson, saved with the entry and shown to student and admin, never changing debits; refunds as `CN-YYYY-NNNNN` credit notes at the latest paid package rate, paid out or kept as account credit that a trigger applies to the next invoice; a notification outbox (in-app always, email via Resend and WhatsApp once keys are set) with retries and reminders.
- **Scenarios**: 15, 20–23, 31, 35–38, 45, 46.
- **Left out**: a real payment gateway (the brief forbids it) and automatic bank reconciliation.

### I2 — Tutor earnings statement, payouts and payslips

- **Pain point**: "Tutors ask the admin every month what they will be paid."
- **Who it helps**: tutors (they see what each lesson earns and why, without asking), the admin (no monthly round of questions; the payout comes from approved data), finance (withholding is stored on each payout row).
- **Why over alternatives**: a single monthly total cannot explain itself, and a payroll spreadsheet drifts from what was approved. One function computes both the approval preview and the posted earnings, and payouts are generated only once a month is fully approved, so the amount paid is the amount approved.
- **Design**: every lesson of the month with its status (upcoming, needs entry, awaiting approval, approved), the projected amount until approval, and monthly and all-time totals. The admin previews the exact lines approval posts (one function behind both).
- **Also built (phase 16)**: a monthly payout per tutor (gross = approved earnings, withholding at the `tutor_withholding_rate_bp` stored on the row, net), generated only when every logbook of the month is approved, and a PDF payslip in the theme for that tutor and the admin. PPh 21 depends on each tutor's tax status, so finance sets it (default 0, printed as "not set").
- **Scenarios**: 10, 11, 39, 40, 44.
- **Left out**: sending money through a bank API and e-Bupot filing.

### I3 — Class profitability, overhead, forecast and trends

- **Pain point**: "The admin cannot tell whether a class is profitable."
- **Who it helps**: the admin and the owner (which classes make money, and whether to raise a rate or fill seats before scheduling more lessons).
- **Why over alternatives**: the brief's margin alone counts prepaid cash as profit until a logbook is approved, so it is paired with an accrual figure instead of replacing it; overhead is split by hours taught rather than evenly, so busy classes carry more of the shared rent; the profit table appears while a class is created, so a loss-making price is caught before anyone pays.
- **Design**: two numbers side by side. **Margin** is exactly the brief's: what students paid (minus refunds) minus what tutors earned, i.e. approved earnings, so it moves when a logbook is approved. **Profit so far** follows accrual practice (IFRS 15 / PSAK 72 recognise prepaid tuition over time as the service is delivered, and costs are matched to the same lessons): hours already taught × the student rate minus tutor pay for every lesson taught, approved or awaiting approval. It is the dashboard's headline because it does not jump at approval and never counts prepaid money as profit; the prepaid part (paid − hours taught) is shown apart, and tutor pay awaiting approval is shown under the approved figure. Profit after operating costs subtracts overhead from profit so far. Monthly trends are cash basis (revenue in the month paid, cost in the month taught); a profit-per-package table by class size on the class page and form (students pay, tutor is paid once, what is left) replaces a bare break-even number, and a class that loses money even when full needs explicit confirmation.
- **Also built (phase 17)**: overhead per class or shared, allocated by hours taught that month inside the same SQL, with margin before and after overhead; next month's forecast from scheduled lessons; trend charts over `trend_months`.
- **Scenarios**: 30, 41, 42.
- **Left out**: budgeting across several branches.

## One repo, two apps

One clone, one history and one README for reviewers, but `api/` and `web/` build, test and deploy separately and share only HTTP plus `api/openapi.json`. A monolith would let UI code reach the database; two repos would split the history the brief asks to read.

## Hosts

Supabase (Postgres + Auth, Singapore) and two Vercel projects in `sin1`, closest to users in WIB. Serverless means no always-on process, so correctness lives in request-time settlement and the cron only tidies.

## Deviations from the spec (and why)

- **Prisma instead of raw `pg`** (decided by the human; the brief does not constrain the data layer). SQL migrations stay the source of truth; `schema.prisma` is introspected, never migrated.
- **Hosted Supabase and deploy not done yet**: the build machine had no Docker, and the human asked to keep to a local database. Development used a local Postgres for SQL and the Supabase CLI stack in CI (auth, pgTAP, integration and Playwright end-to-end), which runs on every pull request. Phase 9's deploy and the live URLs are the first next step; docs/DEPLOY.md is ready for it.
- **Build order**: API phases 10–11 ran before web phases 7–8 so the web types were generated once from a complete contract.
- **Unit of work across modules**: a workflow's transaction binds the repositories it needs (e.g. enrollment + invoice + audit), so one module's service can write another module's table inside the same transaction.
- **Extra invariants**: non-negative balance and append-only ledger/audit triggers; non-negative account credit; paid payouts read-only; an `INVOICE_NOT_PAID` code for reverting an unpaid invoice.
- **Payment postings**: each payment of an invoice is a ledger posting, so a reverted invoice can be paid again without a double credit.
- **Account credit applied by trigger**: so it reaches every invoice, including automatic top-ups issued by settlement SQL.
- **PDF downloads through the web**: a route handler forwards the session's bearer token, because a link cannot carry it; the API still checks ownership.
- **Tutors see students' hours left (A6 widened)**: the tutor class detail lists each student's paid hours and what is left after the scheduled lessons, and the add-lesson form warns when a lesson goes past them. A6 kept the tutor to names so no money leaks; hours are not money, and without them a tutor can schedule lessons nobody has paid for while still earning the fee. The student rate and revenue stay hidden.
- **`config.jsonc`**: the current Supabase CLI writes JSONC instead of `config.toml`; sign-ups are off there.

## Next steps (another day)

1. **Deploy** (phase 9 and the final deploy): hosted Supabase in Singapore and the two Vercel projects per docs/DEPLOY.md, then the live URLs in the README and the smoke test.
2. **Linked parent accounts** (D7): today parents read through their child's login.
3. Partial credit application across several invoices is per invoice; a statement of account per student would make it clearer.
4. Bank-statement import to match transfer references to claimed invoices automatically.
5. Payroll export for finance (CSV of payouts per month).
