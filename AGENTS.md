# Agent instructions — sg-classes (monorepo)

This repo holds two separate applications, not a monolith:

- `api/` — Express 5 REST API, layered MVC (request DTO + validation → controller → service → repository, response DTO + mapper), owner of the database. Rules: `api/AGENTS.md`.
- `web/` — Next.js app with the three role-based views, layered the same way (schema → action → service → ApiClient). Rules: `web/AGENTS.md`.
- `supabase/` — schema, seed and database tests, owned by the API.

Each app has its own `package.json`, build, tests, env and Vercel project. Neither imports code from the other; the contract is HTTP plus `api/openapi.json`. Root `package.json` only defines npm workspaces and the scripts `setup`, `dev` and `check`.

Code style for both apps: TypeScript strict, classes with constructor injection for services, repositories and clients; one responsibility per class; no N+1 queries; every list paginated. No database ENUM types and no magic values: statuses come from reference tables (codes generated into `codes.generated.ts`), tunable numbers from `app_settings` (SPEC A7.1).

Scope: everything in `docs/SPEC.md` is required, including the improvement extensions (packages, attendance, refunds and account credit, notifications, payouts and payslips, overhead, forecast, trends, user accounts, reschedules and substitutes, hour adjustments, PDF documents). Build in the order of Part D so every phase ends in a working, pushed app.

Read `docs/SPEC.md` in full before writing code, then the AGENTS.md of the app you are working in. Deployment is in `docs/DEPLOY.md`.

## Part D — Build order, commits, checkpoints

Deadline: 24 hours after the brief was received. The full scope is budgeted at about 20¾ hours across 18 phases, which leaves little slack, so start at once and deploy early (phase 9). Phases 1–13 deliver and document everything the brief requires, phases 14–18 add the improvement extensions and the operational corrections (accounts, reschedules, credits, documents), and phase 18 ends with the final test, deploy and docs pass. Every phase ends with a working, pushed app, so the repo can be submitted at any point. Work one phase at a time, and do not start a phase until the previous one passes `npm run check` and is committed.

| # | App | Phase | Example commits | Budget |
| --- | --- | --- | --- | --- |
| 1 | root + api | Monorepo root (workspaces, AGENTS.md, setup script, CI), then `api/`: TypeScript, lint, Vitest, Express with `/health`, env validation, `supabase init` | `chore: monorepo root with workspaces`, `chore(api): scaffold express typescript`, `ci: api and web jobs` | 45m |
| 2 | api | Schema `app`: reference tables and default settings, tables, CHECKs, uniques, exclusion constraint, indexes | `feat(db): core schema with constraints` | 45m |
| 3 | api | Triggers from A7, Data API lockdown, sign-ups off | `feat(db): invariant triggers and data api lockdown` | 45m |
| 4 | api | Base seed, separate demo seed, pgTAP tests | `feat(db): base seed`, `feat(db): separate demo seed`, `test(db): pgtap invariants` | 1h |
| 5 | api | Auth middleware, `/me` with locale, error mapping, OpenAPI skeleton and export | `feat(api): supabase jwt auth and error mapping` | 45m |
| 6 | api | Classes with archive, enrollments, invoices, payment, revert, void | `feat(api): enrollment and invoicing` | 1h15 |
| 7 | web | Scaffold, tokens, DM Sans, UI kit, next-intl (en, id), login, role layouts, `gen:api` | `chore(web): scaffold next with design tokens`, `feat(web): english and indonesian`, `feat(web): login and role layouts` | 1h30 |
| 8 | web | Student catalog, enroll, invoices; admin classes and invoices | `feat(web): catalog and enrollment` | 1h |
| 9 | both | First deploy (Part F): hosted Supabase, `api` and `web` as two Vercel projects; run the enroll → pay → see class loop online | `chore(deploy): vercel projects and production config` | 45m |
| 10 | api | Lessons, settlement job, hour ledger, auto top-up | `feat(api): lessons and hour ledger` | 1h |
| 11 | api | Logbooks, review, earnings, reports, audit log | `feat(api): logbook review and tutor earnings` | 1h15 |
| 12 | web | Tutor schedule, logbook, earnings; admin review and preview; dashboard and profitability | `feat(web): tutor schedule and logbook` | 1h30 |
| 13 | both | Playwright happy path, Part E pass for the brief's scope, deploy, README, ARCHITECTURE, DECISIONS | `test(web): e2e happy path`, `docs: architecture and decisions` | 1h15 |
| 14 | api + web | Package sizes per class, attendance, refunds as credit notes | `feat(api): packages, attendance and refunds` | 1h15 |
| 15 | api + web | Notification outbox, in-app bell, email and WhatsApp channels, reminders | `feat(api): notification outbox and channels`, `feat(web): notification bell` | 1h30 |
| 16 | api + web | Payouts, withholding setting, PDF payslips | `feat(api): tutor payouts and payslips` | 1h15 |
| 17 | api + web | Overhead costs, forecast, trend charts | `feat(api): overhead and forecast`, `feat(web): trend charts`, `docs: final pass` | 1h15 |
| 18 | api + web | User accounts, reschedule and substitute tutor, account credit and hour adjustments, PDF invoices and receipts; then the final Part E pass, final deploy and docs | `feat(api): accounts and corrections`, `docs: final pass` | 2h |

**Stops for human review**

1. After phase 4: the human reads the schema, triggers and both seeds. No API code before approval.
2. After phase 9: the first full loop works on the deployed URLs, in both languages.
3. After phase 13: every brief requirement works end to end for all three roles, tested and documented.
4. After phase 16: packages, attendance, refunds, notifications and payouts work end to end. Phases 17 and 18 then add overhead, forecast and trends, accounts, reschedules, credits and documents, and run the final pass.

At each stop, post: what was built, the commits made, any deviation from SPEC with its reason, and the five-bullet explanation. Then wait for the human to say go.

**Commit rules**

- Conventional Commits. Aim for diffs under about 400 lines. The body explains why when it is not obvious.
- Scope commits by app: `feat(api): …`, `feat(web): …`, `chore: …` for the root. A commit never mixes `api/` and `web/` changes unless it updates the contract (`api/openapi.json` plus the regenerated web types).
- The history should tell the build story. Never squash everything into one commit, and never commit `.env` or generated secrets.
- Push after every phase so the history carries real timestamps. Each phase is a branch and a pull request with a short description (what, why, how it was tested, screenshots for UI) and green CI, merged without squashing so every commit stays visible. Tag each review stop: stop-1-schema, stop-2-first-deploy, stop-3-brief-complete, stop-4-extensions.

**If the deadline gets close**

Everything in this document is in scope; nothing is optional. Phases run in order and each ends in a working, pushed app, so a squeeze never leaves the repo broken. If time is about to run out, stop starting new phases, run the final pass on what is built, and list anything unfinished honestly in DECISIONS.md under next steps.

Never cut a hard rule from A3, a decision from A4, the bilingual UI, the deployment, or the tests that prove them.
