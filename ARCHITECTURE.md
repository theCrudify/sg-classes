# Architecture

Detail lives in [docs/SPEC.md](docs/SPEC.md); this page is the one-page map.

## System

```text
web/ (Next.js, Vercel project 1) ──sign in──▶ Supabase Auth (JWT)
   │  HTTP + Bearer JWT, types generated from api/openapi.json (no shared code)
   ▼
api/ (Express 5, Vercel project 2)
   route → validate(DTO) → controller → service → repository (Prisma) → mapper → response DTO
   │                                       │
   │                                       └─ domain/ (Money, Minutes, WibMonth, state machines, EarningsCalculator)
   ▼  Prisma over pg (Supabase transaction pooler)
Postgres schema `app` — reference tables, constraints, exclusion, triggers. Data API: locked.
```

## Data model

```mermaid
erDiagram
  profiles ||--o{ classes : teaches
  classes ||--|| class_rates : priced_by
  classes ||--o{ enrollments : has
  profiles ||--o{ enrollments : enrolls
  enrollments ||--o{ invoices : billed_by
  enrollments ||--o{ hour_ledger : balance
  classes ||--o{ lessons : schedules
  lessons ||--o{ hour_ledger : debits
  classes ||--o{ logbooks : "one per WIB month"
  logbooks ||--o{ logbook_entries : contains
  lessons ||--o| logbook_entries : "one per ended lesson"
  logbooks ||--o{ logbook_reviews : reviewed_in
  lessons ||--o| tutor_earnings : "once, on approval"
  profiles ||--o{ audit_log : acts
  classes ||--o{ class_packages : offers
  lessons ||--o{ attendance : marks
  enrollments ||--o{ refunds : "credit notes"
  profiles ||--o{ account_credits : "credit ledger"
  profiles ||--o{ tutor_payouts : "paid monthly"
  classes ||--o{ class_costs : overhead
  profiles ||--o{ notifications : outbox
```

Statuses (`enrollment_statuses`, `invoice_statuses`, `lesson_statuses`, `logbook_statuses` …) are reference tables with behaviour flags (`is_live`, `is_open`, `is_active`, `tutor_can_edit`, `is_final` …), not ENUMs. Tunable numbers live in `app_settings`.

## Where business rules are enforced, and why

| Layer                                        | Owns                                                                                                                                                                                                                                                                   | Why here                                                             |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Database (`supabase/migrations`)             | Uniques (one live enrollment, one open invoice, earnings once per lesson), CHECKs, the tutor-overlap exclusion constraint, capacity trigger with a class row lock, WIB month key, month lock, entry guard, immutability and append-only triggers, non-negative balance | Holds for every writer (scripts, future services) and survives races |
| Services (`api/src/modules/*/*.service.ts`)  | Workflows and transitions (state machines), rate snapshots, ownership, seat holds, settlement, audit                                                                                                                                                                   | Multi-step logic needs one transaction and readable code             |
| Scoped repositories + per-role response DTOs | Which rows and which fields each role sees (A6)                                                                                                                                                                                                                        | Column-level hiding per role is impossible with RLS alone            |
| Data API lockdown                            | Schema `app` unexposed, RLS on with no policies, grants revoked                                                                                                                                                                                                        | The anon key is public; nobody reads tables around the API           |

Services pre-check for friendly messages; if a pre-check loses a race, the constraint refuses and `pgErrorMap` returns the same A8 code.

## Folder map

```text
api/src/  app.ts  container.ts (composition root)  routes.ts
          core/  db (Database, UnitOfWork)  http  errors  middlewares  openapi  codes.generated.ts
          domain/  modules/<aggregate>/{routes,controller,service,repository,dto,mapper,service.test}.ts
web/src/  app/ (admin, tutor, student, design-system)  components/ui  features/<domain>/{service,schema,actions}
          lib/api (ApiClient, schema.d.ts, errors)  lib/format (Rupiah, WIB)  i18n  messages/{en,id}.json
supabase/ migrations  seed.sql  seeds/demo.sql  tests/*.test.sql (pgTAP)
```

## Why this pattern

| Pattern                                             | Brief problem it solves                                                                                                        |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Append-only hour ledger                             | "The admin cannot easily tell how many hours each student has left": every hour is traceable, balance = `SUM`                  |
| Reference tables with flags                         | Statuses change without migrations; labels in both languages come from one place (`/meta/codes`)                               |
| Exclusion constraint on `tstzrange`                 | "A tutor's lessons cannot overlap", even under concurrent requests                                                             |
| Earnings unique per lesson + append-only            | "Approving again must not add earnings"                                                                                        |
| UnitOfWork + constructor injection (`container.ts`) | One transaction per workflow; services unit-tested with fakes, no database                                                     |
| Transaction pooler + advisory xact lock             | Serverless instances share Postgres safely; settlement runs once at a time                                                     |
| Notification outbox                                 | Reminders and "your logbook is ready" go out only for committed changes, and a failed WhatsApp send is retried instead of lost |
| Feature flags in `app_settings`                     | Each extension stayed hidden (404) until its scenarios passed, so the app was shippable after every phase                      |
| Credit applied by trigger                           | Account credit reaches every invoice, including automatic top-ups issued by settlement SQL                                     |
| PDFs built in memory (pdfkit)                       | Payslips, invoices, receipts and credit notes in the theme with no file storage to secure                                      |

## Design system

Tokens live only in [`web/src/app/globals.css`](web/src/app/globals.css) (`@theme`): navy, gold, surface, cloud, muted, success, danger, 6px card radius, DM Sans via `next/font`. Lint refuses raw hex anywhere else, and a unit test checks every text/background pair for WCAG AA. Gold is always a background or border with navy text. Primitives in `web/src/components/ui` (Button, Card, Badge, StatusBadge, Table, Dialog, ConfirmDialog, Field, DateTimeInputWIB, Money, DateTimeWIB, HoursBar, Empty/Error/Skeleton, PageHeader, Sidebar, Toast, LanguageSwitcher). `StatusBadge` reads label and tone from `/meta/codes`, so no status is hardcoded in the web app. The live reference is the **`/design-system`** page (any signed-in user), which renders every token and primitive in its states.
