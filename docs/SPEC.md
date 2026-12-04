# Star Generation Classes — Shared Spec

Source of truth for both apps in this repo (`api/` and `web/`). If code and spec disagree, the code is wrong.

## Architecture at a glance

```text
web/  (Next.js app, Vercel project 1)  --1. sign in-->  Supabase Auth (issues JWT)
   |
   | 2. HTTP + Bearer JWT          (no code imports between web/ and api/)
   v
api/  (Express 5 app, MVC, Vercel project 2)
   Routes (verify JWT, role guard, validate request DTO) -> Controller -> Service (rules, tx, audit) -> Repository (scoped SQL)
                                                              |                |
                                                              v                v
                                                  Response DTO + mapper     Domain classes (Money, WibMonth, state machines)
   |                      \--> NotificationDispatcher --> in-app / email (Resend) / WhatsApp provider
   | Prisma over pg (Supabase transaction pooler)
   v
Postgres, schema `app`: reference tables + app_settings (no ENUMs), constraints, exclusion, triggers, notification outbox
   <-- Supabase Data API: locked, no access
```

One repo holds two separately built and deployed apps that share no code. Only the API's repositories touch Postgres (through Prisma), and the Data API is locked so no client can read tables around it.

## Part A — Shared spec: context, roles, hard rules

This spec is the single source of truth for both apps. If code and spec disagree, the code is wrong. If the spec is silent, choose the simplest behaviour consistent with it and record the choice in DECISIONS.md.

### A1. Context

You are building **Star Generation Classes**, group-class enrollment and billing for PT. Generasi Bintang Cemerlang. One tutor teaches several students per class. Students prepay a package of lesson hours at the class's student rate. Tutors are paid the class's tutor rate per hour for each lesson they teach, regardless of how many students attend. Margin = what students pay − what tutors earn.

Today this runs on spreadsheets and WhatsApp. The problems this system must solve:

- The admin cannot see how many hours each student has left.
- The admin cannot see which invoices are unpaid.
- The admin cannot tell whether a class is profitable.
- Tutors ask the admin every month what they will be paid.

Build it as a feature shipped to real admins, tutors and students (1-day budget), not a prototype.

### A2. Roles

- **Admin**: creates classes (student rate, tutor rate, capacity, package hours, assigned tutor). Oversees students, invoices, schedules and logbooks. Previews a month's tutor earnings, then approves the logbook or requests changes. Marks invoices paid.
- **Tutor**: schedules lessons for assigned classes. Writes one logbook entry per ended lesson. Finalises and submits the month's logbook. Sees own earnings per lesson and in total.
- **Student**: enrolls in a class and receives an invoice. Once paid, sees the class schedule, approved logbooks and hours left.

There is no sign-up flow. Only seeded accounts exist.

### A3. Hard rules (from the brief; never weaken)

1. No duplicate enrollment. Capacity is never exceeded, including under concurrent requests.
2. Lesson times are stored as `timestamptz` and entered and shown in WIB (`Asia/Jakarta`, UTC+7). `ends_at > starts_at`. A tutor's active lessons never overlap, across all of their classes. Back-to-back lessons are allowed.
3. One logbook per class per calendar month (WIB). One entry per lesson that has ended. Every entry has a topic, activities, tutor observation and future recommendation, all required.
4. Only admins approve logbooks. An approved logbook and its entries are read-only.
5. Students see only classes they have paid for. Tutors see only classes assigned to them. Logbooks stay hidden from students until approved, at every API surface, including Supabase's auto-generated Data API.
6. Tutor earnings = tutor rate × lesson hours, once per lesson in an approved logbook. 90 minutes at Rp100,000/hour earns Rp150,000. Approving again never adds earnings.
7. Only the admin and that tutor see a tutor's earnings. Tutors never see student rates, invoice amounts, revenue or margin.
8. Payment is simulated. There is no payment gateway.

### A3.1 Conventions

- Money is integer rupiah (`bigint`), never floats. Line amounts round half-up to the whole rupiah.
- IDs are `uuid`. Timestamps are `timestamptz`. APIs exchange ISO-8601 strings in UTC.
- A month key is the first day of the month in WIB, stored as `date` and exposed as `YYYY-MM`.
- The UI is bilingual: English and Bahasa Indonesia. The API returns stable error codes and the web app translates them. Text people write (class names, logbook entries) is shown as written, never translated.
- Time format: `Thu, 3 Dec 2026 · 14:00–15:30 WIB` in English, `Kam, 3 Des 2026 · 14.00–15.30 WIB` in Indonesian. Money is always Rupiah: `Rp150.000`.

## Part A — Decisions, improvements, visibility

Each decision below is enforced in code and tested. DECISIONS.md restates it with the alternative that was rejected and why.

### A4. Decisions

**D1 — Invoice amount and hour usage**

- Each class has `package_hours` (seeded from the default\_package\_hours setting) and may offer more sizes in class\_packages; the student picks one. Invoice amount = `package_hours × student_rate` at issue time. Both values are snapshotted on the invoice.
- Enrolling creates one `initial` invoice. Later packages are `top_up` invoices on the same enrollment, never a second enrollment.
- Hours start counting at payment: `activated_at` = first `paid_at`. Lessons that start before activation never debit that student.
- Every lesson that has ended and is not cancelled or voided debits its full duration from every enrollment active at the lesson's start. Attendance does not matter: the seat was reserved and the tutor is paid either way. Rejected alternative: attendance-based debits, which need attendance tracking and make margin unpredictable.
- Usage lives in an append-only `hour_ledger`: a credit on payment, a debit per lesson, a reversal on void. Balance = `SUM(delta_minutes)`. Unique keys make posting idempotent.
- A debit never exceeds the balance: `debit = min(duration, balance)`. Balance is never negative.
- Debits are posted by an idempotent `settleEndedLessons()` service. It runs at the start of every request that reads balances, so balances and seat holds are always correct when shown. A scheduled run through /internal/settle (protected by CRON\_SECRET) only tidies statuses: Vercel Cron once a day on the Hobby plan, or Supabase pg\_cron every 5 minutes if wanted. Each run takes pg\_try\_advisory\_xact\_lock inside its transaction, which works through Supabase's transaction pooler. Marking an invoice paid settles that class first, so a new package never pays for lessons held while the student had no hours.

**D2 — Admin edits a class with paying students**

- **Student rate**: applies to new invoices only. Issued invoices, paid or unpaid, keep their snapshot.
- **Tutor rate**: applies to lessons that start after the change. Each lesson stores `tutor_rate_snapshot` when scheduled; a rate change updates it only on scheduled lessons with `starts_at > now()`.
- **Package hours**: applies to new invoices only.
- **Capacity**: cannot drop below the current seat count (`CAPACITY_BELOW_ENROLLED`). Nobody is removed.
- **Tutor**: future scheduled lessons move to the new tutor in the same transaction. If the new tutor has overlapping lessons, the change is refused with the list of conflicts (`TUTOR_SCHEDULE_CONFLICT`). Past lessons, their entries and their earnings stay with the tutor who taught them. Until that month's logbook is approved, the previous tutor keeps access to their own lessons and entries in the class, but not to the class itself. For a one-off absence, the admin assigns a single lesson to a substitute tutor (overlap-checked, students notified); that lesson's earnings go to whoever taught it.
- Every edit has an impact preview before saving and is written to the audit log.

**D3 — Out of hours, seat holds, cancellations**

- When balance drops below `low_balance_minutes` (default 180) and the enrollment has no open invoice, a `top_up` invoice is issued automatically.
- Balance 0 → enrollment `exhausted`, `seat_held_until = now() + 7 days`. No further debits. The student keeps read access to past lessons and approved logbooks; the upcoming schedule shows a top-up prompt. Paying the top-up reactivates the enrollment. When the hold expires the enrollment becomes `ended` and the seat is released. After that, the student keeps read-only access to approved logbooks for the months they had an active package, and nothing else.
- An unpaid initial invoice holds the seat for 48 hours (`due_at`). After that the invoice is voided, the enrollment ends and the seat is released. Top-up invoices never expire: they stay open until paid or voided by an admin, and their due date is the end of the seat hold.
- Seat holds are evaluated in queries (`seat_held_until > now()`), so capacity is always correct even before the job tidies statuses.
- **Cancel** (before start): tutor for own lessons, or admin, reason required. No debit, no earnings, no entry needed. Rescheduling before start is allowed for the tutor and the admin under the same overlap and month-lock rules, and students are notified of every reschedule or cancellation.
- **Void** (after end): admin only, while that month's logbook is not approved. Writes ledger reversals and removes the draft entry.
- Scheduling, cancelling or voiding lessons in a month whose logbook is `submitted` or `approved` is refused (`LOGBOOK_LOCKED`).
- Tutors may backfill a lesson in the past for a month whose logbook is still a draft. Tutors can record a lesson they forgot to schedule, and reviewers can test logbooks without waiting for real time to pass.

**D4 — Admin finds a problem in a submitted logbook**

- Admin uses **Request changes** with a required note, plus optional notes per entry. Status `submitted → changes_requested`. The tutor edits and resubmits.
- Admins never edit the tutor's text, so authorship stays clear. Every review action is stored in `logbook_reviews` and shown to the tutor.
- State machine: `draft → submitted → (changes_requested → submitted)* → approved`. `approved` is terminal. A tutor can submit a month only after it has ended in WIB (MONTH\_NOT\_ENDED otherwise), so lessons can still be added until the last day. Tutors may backfill past lessons, so the flow can be tested at any time.

**D5 — How an invoice becomes Paid**

- Only an admin marks an invoice Paid, entering a method (`bank_transfer`, `cash`, `other`) and a reference. The same transaction records `paid_at` and `paid_by`, posts the ledger credit and activates the enrollment.
- A student may press **I've paid** with a transfer reference. This sets `claimed_at` and puts the invoice in the admin's verification queue. It never changes status.
- **Revert payment**: admin only, reason required, allowed only while the enrollment balance ≥ the invoice's minutes, meaning none of that package was used. It posts a reversal and returns the invoice to `unpaid` with a new 48-hour `due_at`. Otherwise it is refused with `PAYMENT_ALREADY_CONSUMED`; a partly used package goes through a refund instead (I1). A successful revert that leaves the enrollment with no paid hours returns it to pending, with a fresh 48-hour seat hold.
- Admin may void an unpaid invoice with a reason. Invoice numbers follow `INV-YYYY-NNNNN` and are never reused.

**D6 — Catalog exception**

To enroll, a student must see open classes. The catalog shows public fields only: name, description, tutor name, package hours, package price and seats left. Schedule, roster and logbooks stay hidden until payment.

**D7 — One logbook for the whole class**

Every student in a class reads the same logbook. There is no parent role: students read it with their own login. Entries describe the class as a group, and the entry form reminds tutors not to write private notes about one student, because every classmate reads them. DECISIONS.md notes that the brief names parents as readers but asks for no parent accounts, so parents read through their child's login; linked parent accounts go on the next-day list.

**D8 — Archiving a class**

An admin can archive a class only when it has no live enrollment (`pending`, `active`, `exhausted`) and no upcoming lesson; otherwise `409 CLASS_NOT_ARCHIVABLE`. An archived class leaves the catalog and becomes read-only. Its history, invoices and earnings stay.

**D9 — Lesson length**

By default (A7.1 settings), lessons last 30 to 240 minutes in 15-minute steps. Every debit is then whole minutes, and earnings stay whole rupiah for any tutor rate divisible by 4 (90 minutes at Rp100,000/hour = Rp150,000). This is a deliberate rule, not a brief requirement, and DECISIONS.md says so.

**D10 — Accounts, corrections and documents**

- No self sign-up, as the brief requires. Admins create tutor and student accounts server-side through the Supabase Admin API, with a one-time password that must be changed at first login. Admins can deactivate an account: it can no longer sign in, and its history stays. The six seeded accounts work unchanged.
- Disputes and goodwill: an admin can post a signed hour adjustment with a required reason. It is a ledger row like any other, audit-logged and visible to the student, so balances are never edited by hand.
- Students download every invoice, receipt and credit note as a PDF in the Star Generation theme; admins can download any of them.

### A5. Improvements (required by the brief)

**I1 — Hours ledger, flexible packages, refunds, attendance and reminders**

- Helps: admins see hours left per student without a spreadsheet; students see every debit tied to a lesson, choose a package size and get reminders before money or hours run out; the business stops teaching unpaid lessons and collects top-ups earlier.
- What:
  - Append-only hour ledger with an automatic top-up below `low_balance_minutes`.
  - Package sizes per class (`class_packages`); the student picks one on enroll and on top-up.
  - Refunds as credit notes (`CN-YYYY-NNNNN`): the admin refunds unused minutes at the package's rate snapshot, simulated like payments, and the ledger records the reversal. A payment revert (D5) stays for packages with no hours used. A refund is paid out as cash or kept as account credit; credit is applied automatically to the student's next invoice, which is how remaining hours move to another class when a class ends or a student switches.
  - Attendance per student per lesson, recorded with the logbook entry and shown to the student and the admin. It never changes debits, which stay as D1 decides.
  - Notifications through an outbox: in-app always, email through Resend and WhatsApp through a provider API once their keys are set. Events: invoice issued, invoice due soon, low balance, hours exhausted, lesson tomorrow, logbook approved, changes requested, payout paid.
- Why this over alternatives: it attacks the first pain point at its root. A ledger beats a counter because every hour is traceable, and reminders cut unpaid invoices without the admin chasing people on WhatsApp by hand.
- Left out: a real payment gateway, which the brief forbids, and automatic bank reconciliation.

**I2 — Tutor earnings statement, payouts and payslips**

- Helps: tutors stop asking the admin what they will be paid; the admin gets one payout list per month.
- What:
  - Every lesson with a status (`upcoming`, `awaiting entry`, `awaiting approval`, `approved`), with monthly and all-time totals.
  - A monthly payout per tutor (`tutor_payouts`): gross = approved earnings, withholding = gross × `tutor_withholding_rate_bp`, net = gross − withholding. The admin marks it paid with a transfer reference, and the tutor sees the status.
  - A PDF payslip per payout in the Star Generation theme, downloadable by that tutor and the admin.
- PPh 21: the correct rate depends on each tutor's tax status, so finance sets it as a setting (default 0, printed as "not set" on the slip) instead of the code guessing a formula.
- Why this over alternatives: it answers the second pain point directly and closes the loop from lesson taught to salary paid.
- Left out: sending money through a bank API, and e-Bupot tax filing.

**I3 — Class profitability, overhead, forecast and trends**

- Helps: the admin and the owner see whether each class makes money, now and next month.
- What:
  - Margin exactly as the brief defines it: what students paid (paid invoices − credit notes) − what tutors earned (approved tutor earnings). It moves when a logbook is approved.
  - Beside it, a labelled earned margin, shown as "Profit so far": hours already debited × package rate − tutor pay for every taught lesson, approved or awaiting approval. Paid-but-untaught money is shown apart as prepaid, so it is never mistaken for profit. It complements the brief's margin and never replaces it.
  - Overhead: admins record monthly costs per class or shared (`class_costs`). Shared costs are allocated to classes by hours taught that month, and margin is shown before and after overhead.
  - Forecast for next month: tutor cost from scheduled lessons, revenue from scheduled lessons × active students × package rates, and cash expected from open invoices.
  - Trend charts over the last `trend_months` months: revenue, tutor cost, overhead and margin, per class and in total.
  - Break-even guard on the class form: live unit economics, break-even seats `ceil(tutor_rate / student_rate)` and a profit-per-package table by class size (what students pay, the tutor's pay for those hours, what is left). A class that cannot profit even when full needs explicit confirmation.
- Why this over alternatives: it answers the third pain point with numbers the owner can act on before a class loses money.
- Left out: budgeting across several branches.

Foundation, not counted as an improvement: an audit log of every money, rate, setting and approval action.

### A6. Visibility matrix

Enforced by scoped repository queries and per-role response DTOs. Anything outside a caller's scope returns `404`, never `403`, so existence never leaks.

| Data | Admin | Tutor | Student |
| --- | --- | --- | --- |
| Class basics | All | Assigned classes | Catalog fields; full detail for paid classes |
| Student rate, invoice amounts | Yes | Never | Catalog price and own invoices |
| Tutor rate | Yes | Own classes | Never |
| Roster | Full | Names and enrollment status of students in own classes | Seat count only |
| Hours left | All | Per student in own classes, in minutes: paid hours left and what remains after the scheduled lessons | Own |
| Hour ledger rows | All | Never | Own |
| Lessons | All | Own classes; after reassignment, only lessons they taught | Paid classes; upcoming hidden while exhausted |
| Logbooks and entries | All statuses | Own classes, all statuses | `approved` only, paid classes; after the enrollment ends, only months with an active package |
| Earnings | All | Own only | Never |
| Revenue, margin | Yes | Never | Never |
| Audit log | Yes | Never | Never |

Tutors see hours, never money. Without hours left a tutor could schedule lessons nobody has paid for and still earn the fee, so the tutor class detail lists each student's paid hours and what is left after the scheduled lessons, and the schedule form warns when a lesson goes past them. The brief's limits stay intact: tutors never see student rates, invoice amounts, revenue or margin, and only the admin and that tutor see a tutor's earnings (scenario 13 still deep-scans every tutor response).

## Part A — Data model and API contract

### A7. Data model

All application tables live in schema `app`, which the Supabase Data API does not expose. There are no ENUM types and no magic values: statuses, roles and kinds are reference tables, and tunable numbers live in `app_settings` (A7.1). The codes listed in comments are seeded rows, not types.

```sql
-- reference tables: code text PK, label_en, label_id, sort_order, tone (badge colour), plus behaviour flags
roles               -- admin, tutor, student
locales             -- en, id
class_statuses      (accepts_enrollment)                                  -- active, archived
enrollment_statuses (is_live, seat_expires, grants_access, debits_hours)  -- pending, active, exhausted, ended
invoice_kinds                                                             -- initial, top_up
invoice_statuses    (is_open, is_paid)                                    -- unpaid, paid, void
ledger_kinds                                  -- purchase, lesson, lesson_reversal, purchase_reversal, adjustment
lesson_statuses     (is_active)                                           -- scheduled, cancelled, voided
logbook_statuses    (tutor_can_edit, locks_schedule, visible_to_students, is_final)
                                              -- draft, submitted, changes_requested, approved
review_actions                                                            -- request_changes, approve
payment_methods     (is_enabled)                                          -- bank_transfer, cash, other
refund_statuses     (is_final)                                -- pending, paid
payout_statuses     (is_final)                                -- draft, paid
cost_categories                                               -- room, marketing, admin, other
notification_kinds  (default_channels)                        -- invoice_issued, invoice_due, low_balance, …
notification_channels (is_enabled)                            -- in_app, email, whatsapp
notification_statuses                                         -- pending, sent, failed
app_settings        (key text PK, value jsonb, value_type, min_value, max_value, description,
                     updated_by, updated_at)

profiles        (id uuid PK = auth.users.id, full_name, email, role → roles,
                 preferred_locale → locales)
classes         (id, name, description, tutor_id → profiles, capacity int > 0,
                 package_hours int > 0, status → class_statuses, created_at, updated_at)
class_rates     (class_id PK → classes, student_rate bigint > 0, tutor_rate bigint > 0,
                 updated_at, updated_by)
enrollments     (id, class_id, student_id, status → enrollment_statuses, is_live bool*,
                 activated_at, seat_held_until, ended_at, created_at)
                 UNIQUE (class_id, student_id) WHERE is_live
invoices        (id, number UNIQUE, enrollment_id, student_id, class_id, kind → invoice_kinds,
                 hours, rate_snapshot, amount, status → invoice_statuses, is_open bool*,
                 issued_at, due_at, paid_at, paid_by, payment_method → payment_methods,
                 payment_ref, claimed_at, claim_ref, voided_at, void_reason)
                 CHECK (amount = hours * rate_snapshot)
                 UNIQUE (enrollment_id) WHERE is_open          -- one open invoice
hour_ledger     (id, enrollment_id, kind → ledger_kinds, delta_minutes int, rate_snapshot bigint,
                 invoice_id?, lesson_id?, note, created_at)
                 UNIQUE (enrollment_id, lesson_id, kind) WHERE lesson_id IS NOT NULL
                 UNIQUE (invoice_id, kind) WHERE invoice_id IS NOT NULL
lessons         (id, class_id, tutor_id, starts_at, ends_at, month date,
                 tutor_rate_snapshot bigint, status → lesson_statuses, is_active bool*,
                 status_reason, settled_at, created_by, created_at)
                 CHECK (ends_at > starts_at)
                 EXCLUDE USING gist (tutor_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&)
                   WHERE (is_active)
logbooks        (id, class_id, month date, status → logbook_statuses,
                 submitted_at, submitted_by, approved_at, approved_by)
                 UNIQUE (class_id, month); CHECK (extract(day from month) = 1)
logbook_entries (id, logbook_id, lesson_id UNIQUE, author_id, topic, activities,
                 observation, recommendation, updated_at)   -- each text CHECK length(trim(x)) > 0
logbook_reviews (id, logbook_id, admin_id, action → review_actions, note,
                 entry_notes jsonb, created_at)
tutor_earnings  (id, lesson_id UNIQUE, logbook_id, tutor_id, class_id, minutes, rate,
                 amount, approved_at)
audit_log       (id, actor_id, action, entity, entity_id, before jsonb, after jsonb,
                 reason, created_at)

-- * flag copied from the status row by trigger, because a partial index or
--   exclusion constraint can only test the row's own columns
```

Tables for the improvements (I1–I3):

```sql
class_packages  (id, class_id, hours int > 0, is_active, UNIQUE (class_id, hours))
attendance      (lesson_id, enrollment_id, present bool, note, PRIMARY KEY (lesson_id, enrollment_id))
refunds         (id, number UNIQUE, enrollment_id, invoice_id, minutes, rate_snapshot, amount,
                 reason, status → refund_statuses, created_by, created_at, paid_at, payment_ref)
                 CHECK (amount = round(minutes * rate_snapshot / 60.0))
tutor_payouts   (id, tutor_id, month date, gross, withholding_rate_bp, withholding, net,
                 status → payout_statuses, paid_at, paid_by, payment_ref)
                 UNIQUE (tutor_id, month); CHECK (net = gross - withholding)
class_costs     (id, class_id?, month date, category → cost_categories, amount, note, created_by)
                 -- class_id NULL = shared overhead, allocated by hours taught
notifications   (id, recipient_id, kind → notification_kinds, channel → notification_channels,
                 payload jsonb, status → notification_statuses, attempts, send_after,
                 sent_at, read_at, error)       -- outbox, written in the business transaction
account_credits (id, student_id, amount, refund_id, applied_invoice_id?, created_at)
-- profiles gain is_active and must_change_password; invoices gain credit_applied
-- and CHECK (amount_due = amount - credit_applied)
```

Triggers (database invariants that hold whoever writes):

- `lessons_set_month`: sets `month` from `starts_at AT TIME ZONE 'Asia/Jakarta'`. This cannot be a generated column because `AT TIME ZONE` is not immutable.
- `*_sync_flags`: copies `is_live`, `is_open` and `is_active` from the status row on insert and on status change. A trigger on each reference table re-syncs existing rows if a flag ever changes.
- `enrollments_capacity_guard`: locks the class row `FOR UPDATE`, counts live enrollments that hold a seat now (`is_live`, and either the status does not `seat_expires` or `seat_held_until > now()`), and raises `CAPACITY_FULL`.
- `lessons_duration_guard`: duration between the `lesson_min_minutes` and `lesson_max_minutes` settings, in steps of `lesson_step_minutes`; raises `INVALID_LESSON_TIME`.
- `logbook_entries_guard`: the lesson has ended, `is_active`, and matches the logbook's class and month; the parent logbook's status has `tutor_can_edit`.
- `logbooks_immutable`: refuses UPDATE or DELETE of a logbook whose status `is_final`, and of its entries.
- `tutor_earnings_append_only`: refuses UPDATE and DELETE.
- `lessons_month_lock`: refuses insert, reschedule, cancel or void of lessons in a month whose logbook status `locks_schedule`.
- Custom errors use `RAISE EXCEPTION '<CODE>: <message>' USING ERRCODE = 'P0001'` so the API can map them.

Lockdown: `ENABLE ROW LEVEL SECURITY` on every table with no policies for `anon` or `authenticated`, plus `REVOKE ALL ON SCHEMA app FROM anon, authenticated`.

### A7.1 No ENUM types, no magic values

- Statuses, roles, kinds and payment methods are rows in reference tables. Status columns are `text` foreign keys, so reads need no join and unknown values are still refused. A new status is an INSERT, not an `ALTER TYPE` migration. Postgres enums are not slow; the reason is flexibility at the same speed.
- Rules test flags, never literal codes: capacity counts `is_live` seats, settlement debits `debits_hours` enrollments, students read `visible_to_students` logbooks, immutability checks `is_final`.
- Labels in English and Indonesian come from the same tables through `GET /meta/codes`, which the web app caches. No second list of status names exists anywhere.
- Every tunable number lives in `app_settings` with its type and allowed range, seeded with the defaults used in D1–D9:

| Key | Default | Used by |
| --- | --- | --- |
| `invoice_hold_hours` | 48 | D3 seat hold for an unpaid initial invoice |
| `exhausted_hold_days` | 7 | D3 seat hold after hours run out |
| `low_balance_minutes` | 180 | D3 automatic top-up |
| `default_package_hours` | 12 | D1 package size for new classes |
| `lesson_min_minutes`, `lesson_max_minutes`, `lesson_step_minutes` | 30, 240, 15 | D9 lesson length |
| `invoice_number_prefix` | INV | D5 invoice numbers |
| `tutor_withholding_rate_bp` | 0 (set by finance) | I2 payouts and payslips |
| `reminder_invoice_due_hours`, `reminder_lesson_hours` | 24, 24 | I1 reminders |
| `notification_max_attempts` | 5 | I1 outbox retries |
| `refund_number_prefix` | CN | I1 credit notes |
| `trend_months` | 6 | I3 trend charts |
| `feature_packages`, `feature_refunds`, `feature_notifications`, `feature_payouts`, `feature_costs_forecast` | false until the phase's scenarios pass, then true | Quality gate: an extension's routes and screens stay hidden until it is complete, so a reviewer never meets a half-built feature |

- Admins change settings on a Settings page (`GET` and `PATCH /admin/settings`). Each change is checked against its type and range, written to the audit log, and live within 60 seconds. SQL reads settings through `app.setting_int(key)`; the API through a cached `SettingsService`.
- Reference rows and default settings ship in a migration, not in `seed.sql`, because the app cannot run without them.
- One source of truth for codes in TypeScript: `npm run gen:codes` reads the reference tables into `api/src/core/codes.generated.ts`, and CI fails if it is stale. State machines use those constants to name a target status; no other code compares against a string.
- What stays fixed in code, on purpose: the API contract (routes and the A8 error codes, in one `errorCodes.ts`) and the brief's facts (WIB time zone, Rupiah). Changing those is a contract change, not a setting.

### A8. API contract

Base path `/api/v1`. Every route except `/health` and `/api/v1/openapi.json` needs `Authorization: Bearer <Supabase access token>`. The one exception, /internal/settle, takes the CRON\_SECRET bearer instead. JSON bodies use camelCase. Errors always look like `{ "error": { "code": "CAPACITY_FULL", "message": "…", "details": {} } }`.

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| GET, PATCH | `/me` | Any | Current user: id, name, email, role, locale. PATCH sets the preferred locale |
| GET | `/student/catalog` | Student | Open classes, D6 fields only |
| POST | `/student/enrollments` | Student | Enroll `{classId}` → enrollment + initial invoice |
| GET | `/student/classes` | Student | Paid classes with hours left and next lesson |
| GET | `/student/classes/:classId` | Student | Lessons and balance for a paid class |
| GET | `/student/classes/:classId/ledger` | Student | Hour ledger rows |
| GET | `/student/classes/:classId/logbooks` | Student | Approved logbooks by month |
| GET | `/student/logbooks/:id` | Student | One approved logbook with entries |
| GET | `/student/invoices` | Student | Own invoices |
| POST | `/student/invoices/:id/claim` | Student | I've paid `{reference}` |
| GET | `/tutor/classes` | Tutor | Assigned classes with tutor rate |
| GET | `/tutor/classes/:classId` | Tutor | Class detail; roster names with status and hours left (A6), and the minutes scheduled lessons will still use |
| GET | `/tutor/lessons` | Tutor | Own lessons `?from&to` |
| POST | `/tutor/classes/:classId/lessons` | Tutor | Schedule or backfill `{startsAt, endsAt}` |
| POST | `/tutor/lessons/:id/cancel` | Tutor | Cancel before start `{reason}` |
| GET | `/tutor/classes/:classId/logbooks/:month` | Tutor | Logbook, lessons needing entries, review notes |
| PUT | `/tutor/lessons/:id/entry` | Tutor | Upsert the lesson's entry |
| POST | `/tutor/logbooks/:id/submit` | Tutor | Finalise and submit |
| GET | `/tutor/earnings` | Tutor | Earnings statement `?month` |
| GET | `/admin/dashboard` | Admin | KPIs and queues |
| GET, POST | `/admin/classes` | Admin | List, create |
| GET, PATCH | `/admin/classes/:id` | Admin | Detail, edit |
| POST | `/admin/classes/:id/preview-change` | Admin | Impact of an edit before saving |
| GET | `/admin/tutors` | Admin | Tutors for assignment |
| GET | `/admin/students`, `/admin/students/:id`, `/admin/students/:id/ledger` | Admin | Students, hours per class, hour ledger across classes |
| GET | `/admin/invoices` | Admin | `?status&claimed` |
| POST | `/admin/invoices/:id/mark-paid` | Admin | `{method, reference}` |
| POST | `/admin/invoices/:id/revert-payment` | Admin | `{reason}` |
| POST | `/admin/invoices/:id/void` | Admin | `{reason}` |
| GET | `/admin/lessons` | Admin | `?classId&from&to` |
| POST | `/admin/lessons/:id/cancel`, `/admin/lessons/:id/void` | Admin | `{reason}` |
| GET | `/admin/logbooks`, `/admin/logbooks/:id` | Admin | Review queue, detail |
| GET | `/admin/logbooks/:id/earnings-preview` | Admin | Lines and total, same function as approve |
| POST | `/admin/logbooks/:id/approve` | Admin | Approve and post earnings |
| POST | `/admin/logbooks/:id/request-changes` | Admin | `{note, entryNotes?}` |
| GET | `/admin/reports/profitability` | Admin | Per-class money view |
| GET | `/admin/reports/tutor-earnings` | Admin | Per tutor per `?month` |
| GET | `/admin/audit-log` | Admin | Searched, sorted and paged (list contract below) |
| GET, POST | `/internal/settle` | Cron | Scheduled settlement (Vercel Cron calls it with GET); needs the CRON\_SECRET bearer, no user token |
| GET | `/meta/codes` | Any | Reference codes with labels in both languages and their flags |
| GET, PATCH | `/admin/settings` | Admin | Read and change A7.1 settings within their ranges |

**List contract.** Every list the web app shows as a table is searched, sorted and paged by the API, never in the browser: `?q=&sort=&dir=&page=&limit=` in (limit 10 by default, 100 at most; `sort` is a whitelist per endpoint, so only known columns reach ORDER BY), `{ items, total, page, limit }` out, from one query with `count(*) over()`. Page numbers are used because these tables sort by any column, which a keyset cursor cannot follow. Feeds keep a keyset cursor: lessons on `(starts_at, id)` and in-app notifications on `(created_at, id)`.

| Error code | HTTP | When |
| --- | --- | --- |
| `VALIDATION_FAILED` | 400 | Body or query fails the zod schema |
| `UNAUTHENTICATED` | 401 | Missing, expired or invalid token |
| `FORBIDDEN` | 403 | Wrong role for the route prefix |
| `NOT_FOUND` | 404 | Missing or outside the caller's scope |
| `INVALID_LESSON_TIME` | 422 | End before start, or a bad duration |
| `DUPLICATE_ENROLLMENT` | 409 | Student already holds an enrollment in the class |
| `CAPACITY_FULL` | 409 | No seat left |
| `CAPACITY_BELOW_ENROLLED` | 409 | New capacity below current seats |
| `LESSON_OVERLAP` | 409 | Tutor already teaches in that time range |
| `TUTOR_SCHEDULE_CONFLICT` | 409 | Reassignment clashes with the new tutor's lessons |
| `LESSON_NOT_ENDED` | 409 | Entry for a lesson that has not ended |
| `LESSON_ALREADY_STARTED` | 409 | Cancel after the lesson began |
| `LOGBOOK_LOCKED` | 409 | Month's logbook is submitted or approved |
| `LOGBOOK_INCOMPLETE` | 409 | Submit with lessons missing entries or still upcoming |
| `LOGBOOK_NOT_SUBMITTED` | 409 | Approve or request changes on a non-submitted logbook |
| `ALREADY_APPROVED` | 409 | Approve twice |
| `INVOICE_NOT_UNPAID` | 409 | Pay, claim or void an invoice that is not unpaid |
| `PAYMENT_ALREADY_CONSUMED` | 409 | Revert after the package's hours were used |
| `INTERNAL` | 500 | Anything else; no stack trace in the body |
| `CLASS_NOT_ARCHIVABLE` | 409 | Archive a class with a live enrollment or an upcoming lesson |
| `MONTH_NOT_ENDED` | 409 | Submit a logbook before its month has ended in WIB |

Endpoints added by the improvements:

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| POST | `/student/enrollments/:id/top-up` | Student | Top-up invoice for a chosen `{packageId}`; enroll also takes `packageId` |
| GET, POST | `/admin/classes/:id/packages` | Admin | Package sizes offered by a class |
| PUT | `/tutor/lessons/:id/attendance` | Tutor | Present or absent per student, saved with the entry |
| GET | `/admin/refunds` | Admin | Credit notes |
| POST | `/admin/enrollments/:id/refunds` | Admin | Refund unused minutes `{minutes, reason}` |
| POST | `/admin/refunds/:id/mark-paid` | Admin | `{reference}` |
| GET, POST | `/admin/payouts` | Admin | List; generate a month's payouts `{month}` |
| POST | `/admin/payouts/:id/mark-paid` | Admin | `{reference}` |
| GET | `/tutor/payouts` | Tutor | Own payouts |
| GET | `/payouts/:id/slip.pdf` | Tutor, Admin | PDF payslip; a tutor gets only their own |
| GET, POST, DELETE | `/admin/costs` | Admin | Overhead entries |
| GET | `/admin/reports/forecast`, `/admin/reports/trends` | Admin | Next month's forecast; monthly trends |
| GET, POST | `/me/notifications`, `/me/notifications/:id/read` | Any | In-app notifications |
| PATCH | `/tutor/lessons/:id` | Tutor | Reschedule before start |
| PATCH | `/admin/lessons/:id` | Admin | Reschedule, or assign a substitute tutor to one lesson |
| POST | `/admin/enrollments/:id/adjustments` | Admin | Signed hour adjustment {minutes, reason} |
| GET | `/documents/:kind/:id.pdf` | Student, Admin | Invoice, receipt or credit note PDF; a student gets only their own |
| GET, POST, PATCH | `/admin/users` | Admin | List, create tutor or student, deactivate |
| POST | `/me/password` | Any | Change password; required at first login |
| GET | `/admin/classes/:id/students` | Admin | Students on a class with status and hours left |
| GET | `/admin/classes/:id/attendance` | Admin | Attendance report for a class |
| GET | `/student/refunds`, `/student/credit` | Student | Own credit notes; account credit available for the next invoice |
| GET | `/tutor/logbooks` | Tutor | Logbooks of own classes per month with the next step |
| GET | `/tutor/earnings/lines` | Tutor | The month's lessons with what each earns and its status (I2) |
| GET | `/meta/features` | Any | Extensions switched on (A7.1 feature flags) |

Error codes added by the improvements: `PACKAGE_NOT_OFFERED` (422), `REFUND_EXCEEDS_BALANCE` (409), `PAYOUT_MONTH_OPEN` (409, a logbook of that month is not approved yet), `ADJUSTMENT_TOO_LARGE` (422, an hour adjustment longer than the longest lesson).

## Part E — Acceptance tests and Definition of Done

The build is done when all 48 scenarios pass as automated tests and every box below is ticked.

| # | Scenario | Expected |
| --- | --- | --- |
| 1 | Student enrolls twice in the same class | Second call `409 DUPLICATE_ENROLLMENT` |
| 2 | Three students enroll in the capacity-2 class, also fired concurrently with `Promise.all` | Exactly 2 succeed; the third gets `409 CAPACITY_FULL` |
| 3 | Initial invoice passes `due_at` unpaid | Invoice `void`, enrollment `ended`, seat free again |
| 4 | Lesson with end ≤ start, or 50 minutes long | `422 INVALID_LESSON_TIME` |
| 5 | Tutor schedules overlapping lessons in two different classes | `409 LESSON_OVERLAP`; a back-to-back lesson succeeds |
| 6 | Student with an unpaid invoice opens the class detail or lessons | `404` |
| 7 | Student lists logbooks with one draft, one submitted, one approved; repeat against the Supabase Data API with the student's token | Only the approved logbook through the API; no data through `/rest/v1` |
| 8 | Entry for a lesson that has not ended; second save for the same lesson | `409 LESSON_NOT_ENDED`; the second save updates the single entry |
| 9 | Submit last month's logbook with a lesson missing its entry | `409 LOGBOOK_INCOMPLETE` listing that lesson |
| 10 | Admin previews then approves a logbook with one 90-minute lesson at Rp100,000/h | Preview total = approved total = Rp150,000 |
| 11 | Approve the same logbook again; insert the earning again by direct SQL | `409 ALREADY_APPROVED`; SQL refused; earnings row count unchanged |
| 12 | Edit an entry of an approved logbook through the API and by direct SQL | Both refused |
| 13 | Deep-scan every tutor and student response | No `studentRate`, invoice `amount`, `revenue` or `margin` for tutors; no `tutorRate` or earnings for students |
| 14 | Tutor Bima requests Ayu's class | `404` |
| 15 | 12-hour package paid; two 90-minute lessons end; one lesson cancelled; one ended lesson voided | Balance 9h after two lessons; cancel debits nothing; void restores 1.5h |
| 16 | Admin changes student and tutor rates | Issued invoices unchanged; the next top-up uses the new student rate; past lessons keep their rate; future lessons take the new tutor rate |
| 17 | Admin reverts a payment after hours were used | `409 PAYMENT_ALREADY_CONSUMED` |
| 18 | Admin lowers capacity below current seats | `409 CAPACITY_BELOW_ENROLLED` |
| 19 | Admin reassigns the class to a tutor with a clashing lesson | `409 TUTOR_SCHEDULE_CONFLICT` with the clashing lessons |
| 20 | Balance drops below 180 minutes; settlement runs twice | Exactly one top-up invoice exists |
| 21 | An auto top-up invoice passes its due date unpaid while the student still has hours | Invoice stays open; enrollment stays `active` |
| 22 | Student is exhausted, a lesson ends, and the top-up is paid before settlement ran | That lesson does not debit the new package |
| 23 | Admin reverts the only paid initial invoice before any lesson | Enrollment back to `pending` with a 48-hour hold; seat still counted |
| 24 | After reassignment, the previous tutor opens the class, then their own past lesson | Class `404`; own lesson and entry still editable until approval |
| 25 | Enrollment has ended; the student opens logbooks and the schedule | Approved logbooks of months with an active package only; schedule `404` |
| 26 | Admin archives a class with a live enrollment or an upcoming lesson | `409 CLASS_NOT_ARCHIVABLE` |
| 27 | Anyone calls Supabase `signUp` on the project, locally and in production | Refused: sign-ups are disabled |
| 28 | Compare `en.json` and `id.json` | Identical keys; every A8 error code has a message in both |
| 29 | Tutor submits this month's logbook before the month has ended in WIB | `409 MONTH_NOT_ENDED`; lessons can still be added to that month |
| 30 | Two 12-hour packages paid at Rp150,000/h; one approved 90-minute lesson at Rp100,000/h | Margin = Rp3,600,000 − Rp150,000 = Rp3,450,000; earned margin shown separately |
| 31 | Call /internal/settle without the CRON\_SECRET bearer, then twice with it | `401` without it; with it, the second run changes nothing |
| 32 | Call every list endpoint with 1 row and with 50 rows while counting queries; send a request with an unknown body field | Same query count both times; unknown field gets `400 VALIDATION_FAILED` |
| 33 | Admin sets low\_balance\_minutes to 120, then to 100000 | 120 applies to the next settlement with no deploy and is audit-logged; 100000 gets `400 VALIDATION_FAILED` |
| 34 | Write a status code that is not in its reference table, by API and by direct SQL | Both refused by the foreign key |
| 35 | Enroll with a package size the class does not offer, then with one it does | `422 PACKAGE_NOT_OFFERED`; then an invoice for exactly the chosen hours |
| 36 | 12-hour package at Rp150,000/h with 6 hours used; refund 3 hours, then 4 more | Credit note Rp450,000 and 3 hours left; the second gets `409 REFUND_EXCEEDS_BALANCE` |
| 37 | Tutor marks a student absent | The debit is unchanged; the student and the admin see the absence |
| 38 | An invoice is issued; the email key is missing; the WhatsApp provider fails | The in-app row is written in the same transaction; email is skipped as disabled; WhatsApp retries up to the max attempts, then is marked failed |
| 39 | Generate payouts while a logbook of the month is unapproved; approve it; generate twice | `409 PAYOUT_MONTH_OPEN`; then gross = the month's approved earnings; one payout row per tutor |
| 40 | Withholding 250 bp on Rp300,000 gross; download the slip as that tutor, then as another tutor | Withholding Rp7,500, net Rp292,500; the PDF downloads; the other tutor gets `404` |
| 41 | Shared overhead Rp1,000,000 in a month where class A taught 30 hours and class B 10 hours | A carries Rp750,000 and B Rp250,000; margin after overhead drops by those amounts |
| 42 | Read trends and next month's forecast | Trends return trend\_months months; forecast tutor cost = scheduled lessons × their snapshot rates |
| 43 | Tutor reschedules a lesson onto another of their lessons, then to a free slot | `409 LESSON_OVERLAP`; then moved, and enrolled students get a notification |
| 44 | Admin assigns Bima as substitute for one of Ayu's lessons; the month is approved | Bima earns that lesson, Ayu the rest; Bima still cannot open the class |
| 45 | Refund 3 hours as account credit, then enroll in another class | The new invoice shows Rp450,000 credit applied and only the remainder due |
| 46 | Admin posts a +60-minute goodwill adjustment without a reason, then with one | `400 VALIDATION_FAILED`; then balance +1 hour, visible to the student, audit-logged |
| 47 | Admin creates a student account, who signs in, then deactivates another student | First sign-in forces a password change; the deactivated student cannot sign in and keeps their history |
| 48 | Student downloads their own invoice PDF, then another student's | Own PDF downloads; the other gets `404` |

**Definition of Done**

- [ ] The repo runs from a fresh clone in under 10 minutes with `npm run setup` and the README.
- [ ] `supabase db reset` yields exactly 1 admin, 2 tutors, 3 students and 1 class with capacity 2. The demo seed runs only through `npm run seed:demo`.
- [ ] CI is green for both jobs, including the lint rules that keep SQL inside repositories and stop imports across apps, and the check that codes.generated.ts matches the reference tables. Every module in api/ has the same files: routes, controller, service, repository, DTO, mapper and a service test.
- [ ] Scenarios 1–27 and 29–48 are automated in `api/`; scenario 28 runs in `web/`; the Playwright happy path passes.
- [ ] Production is live: the `api` and `web` projects on Vercel and hosted Supabase. The README lists the URLs and the seeded logins, and sign-ups are off.
- [ ] `web/` holds no service-role key and no database URL, and imports nothing from `api/`. Each app ships `.env.example`.
- [ ] Every screen works in English and Bahasa Indonesia, with no hardcoded strings.
- [ ] Theme tokens are used everywhere; no raw hex outside `globals.css`; DM Sans everywhere; 6px card radius.
- [ ] ARCHITECTURE.md fits about one page and contains the ER diagram, the enforcement table and the design-system section.
- [ ] DECISIONS.md covers D1–D9, I1–I3 (who, why, what was left out), the one-repo-two-apps choice, the hosting choice and the next-day list.
- [ ] Git history shows small Conventional Commits, scoped by app, that tell the build story.
- [ ] The human can explain every file, using the five-bullet notes from each phase. Every phase PR merged with green CI, every enabled feature flag has its scenarios passing, and the /design-system page shows every primitive.
