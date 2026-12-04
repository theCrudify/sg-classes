# Star Generation Classes

[![CI](https://github.com/theCrudify/sg-classes/actions/workflows/ci.yml/badge.svg)](https://github.com/theCrudify/sg-classes/actions/workflows/ci.yml)

Group class enrollment and billing for Star Generation: students prepay hour packages, tutors log lessons and see what they earn, and admins see hours left, unpaid invoices and margin per class — in English and Bahasa Indonesia.

## Try it live

Not deployed yet: the hosted Supabase project and the two Vercel projects are the first next step (see [Deploy](#deploy) and DECISIONS.md). Every account below works locally after `npm run setup`, and CI runs the whole app on every pull request.

| Email                   | Password       | Role                    |
| ----------------------- | -------------- | ----------------------- |
| `admin@sg.test`         | `StarGen#2026` | Admin (Nadia Admin)     |
| `tutor.ayu@sg.test`     | `StarGen#2026` | Tutor (Ayu Lestari)     |
| `tutor.bima@sg.test`    | `StarGen#2026` | Tutor (Bima Pratama)    |
| `student.citra@sg.test` | `StarGen#2026` | Student (Citra Dewi)    |
| `student.dimas@sg.test` | `StarGen#2026` | Student (Dimas Saputra) |
| `student.eka@sg.test`   | `StarGen#2026` | Student (Eka Wijaya)    |

There is no sign-up; sign-ups are disabled at the provider.

## What it does

- **Students** enroll in a class (choosing a package size), get an invoice with a 48-hour seat hold, report a transfer, see hours left, upcoming lessons, attendance, approved logbooks, credit notes and account credit, and download invoices and receipts.
- **Tutors** schedule, backfill, reschedule or cancel lessons in WIB, write one logbook entry per ended lesson with attendance, submit the month, and see every lesson's earning status, payouts and payslips.
- **Admins** create classes with live unit economics, mark payments, revert or void them, review logbooks beside the exact earnings approval will post, refund unused hours, adjust hours, generate payouts, record overhead, and read margin, forecast and trends — in English or Bahasa Indonesia, with an audit log of every money and approval action.

| Admin dashboard                                                  | Student home (375px, ID)                                  |
| ---------------------------------------------------------------- | --------------------------------------------------------- |
| ![Admin dashboard](docs/screenshots/admin-dashboard-1280-en.png) | ![Student home](docs/screenshots/student-home-375-id.png) |
| **Tutor schedule**                                               | **Reports (ID)**                                          |
| ![Tutor schedule](docs/screenshots/tutor-schedule-1280-en.png)   | ![Reports](docs/screenshots/admin-reports-1280-id.png)    |

## Run locally from a fresh clone

Prerequisites: Node 22 (`nvm use` reads `.nvmrc`), Docker running, and the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started).

```bash
git clone https://github.com/theCrudify/sg-classes.git
cd sg-classes
npm run setup   # checks tools, installs, starts Supabase, writes api/.env and web/.env.local, resets the database
npm run dev     # api on http://localhost:4000, web on http://localhost:3000
```

`supabase db reset` starts over from the migrations and the base seed. `web/.env.local` holds `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `API_URL`; `api/.env` is described in [`api/.env.example`](api/.env.example).

### Without Docker (local Postgres)

If Docker is not available, run the app against a local PostgreSQL 16+ and a small stand-in for Supabase Auth (`scripts/local/auth.mjs`: password sign-in, refresh, logout and the admin endpoints the app uses; sign-ups stay refused):

```bash
npm ci
node scripts/local/setup.mjs   # user-owned Postgres on :54329 (no sudo), schema + seed, writes api/.env and web/.env.local
node scripts/local/auth.mjs    # login server on :54321 — keep it running
npm run dev                    # api :4000, web :3000
```

`node scripts/local/setup.mjs` again resets the database to the base seed; `node scripts/local/setup.mjs --start` only starts Postgres after a reboot. Data lives in `../.sg-pgdata`, outside the repo.

## Quick tour (about 5 minutes, base seed)

1. Sign in as **Citra**, then **Dimas**: _Find a class_ → _Enroll_ on Math Olympiad — Group A. Each gets an Rp1.800.000 invoice and a 48-hour seat hold.
2. Sign in as **Eka**: the class shows _This class is full_.
3. **Admin** → _Invoices_ → _Mark as paid_ on Dimas's invoice.
4. **Dimas** → _My classes_: 12 of 12 h left.
5. **Ayu** → _Schedule_: add a 90-minute lesson on a day last month (times are WIB), open that month's logbook, write the entry and _Submit for approval_.
6. **Admin** → _Logbooks_ → open it: the earnings preview shows Rp150.000; _Approve_.
7. **Ayu** → _Earnings_: the lesson is Approved at Rp150.000. **Dimas** opens the class and reads the logbook.
8. Switch **EN / ID** in the header on any screen; the choice follows the account.

This exact tour runs in CI as the Playwright happy path.

## Demo data

```bash
npm run seed:demo -w api        # Citra paid last month, an approved logbook with earnings, a draft this month, Science Club for Bima
npm run seed:demo:reset -w api  # removes only those rows
```

The demo seed never runs on `db reset`, CI or deploy, and its dates are computed from now in WIB.

## Tests

```bash
npm run check          # both apps: typecheck, lint, unit + integration tests, web build
supabase test db       # pgTAP: constraints and triggers by direct SQL
npm run e2e -w web     # Playwright happy path + screenshots (needs api and web running)
```

All 48 Part E scenarios are automated: 47 in `api/` (Vitest + supertest, signing in with the seeded accounts through Supabase Auth in CI) and scenario 28 in `web/`. A visibility test deep-scans every tutor and student response for forbidden money fields, a query-count test proves lists stay constant from 1 to 50 rows, 55 pgTAP tests attack the constraints and triggers by direct SQL, and the Playwright happy path runs the quick tour and screenshots each role's pages at 375px and 1280px in both languages.

Optional notification channels: set `RESEND_API_KEY` and `EMAIL_FROM` (email) or `WHATSAPP_API_URL` and `WHATSAPP_API_KEY` (WhatsApp) in `api/.env`; without them those channels stay disabled and in-app notifications still work.

## Project structure

- `api/` — Express 5 REST API (Prisma over Postgres), layered routes → DTO validation → controller → service → repository → mapper.
- `web/` — Next.js app with the admin, tutor and student views; talks to the API over HTTP only.
- `supabase/` — migrations (schema, triggers, lockdown), base seed, demo seed, pgTAP tests.
- `docs/` — the spec ([SPEC.md](docs/SPEC.md)) and deployment ([DEPLOY.md](docs/DEPLOY.md)).

## Design system

Tokens are in `web/src/app/globals.css`; primitives in `web/src/components/ui`. Sign in and open **`/design-system`** to see every token and component in its states. See [ARCHITECTURE.md](ARCHITECTURE.md#design-system).

## Deploy

Two Vercel projects (`api/`, `web/`) in Singapore plus a hosted Supabase project; steps, env and the cron are in [docs/DEPLOY.md](docs/DEPLOY.md).

## Troubleshooting

- **Port 3000, 4000 or 54322 in use**: stop the other process, or `supabase stop` an old stack.
- **Docker not running**: `npm run setup` says so; start Docker Desktop and run it again.
- **Login fails**: the seed did not run — `supabase db reset`.

## More

- [ARCHITECTURE.md](ARCHITECTURE.md) — data model, where rules are enforced, design system.
- [DECISIONS.md](DECISIONS.md) — the open decisions, improvements, deviations and next steps.
- [docs/PROSES-BISNIS.md](docs/PROSES-BISNIS.md) ([Word](docs/PROSES-BISNIS.docx)) — the business process start to end, in Bahasa Indonesia (roles, money and hours, every rule, a worked example).
