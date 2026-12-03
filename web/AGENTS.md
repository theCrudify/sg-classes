# Agent instructions — web/

Read the root `AGENTS.md` and `docs/SPEC.md` first.

## Part C — Frontend prompt (`web/`)

You are a senior React and Next.js engineer. Build `web/`, the three role-based views for Star Generation Classes, inside the `sg-classes` monorepo. `web/` is a separate application with its own `package.json`, build and deploy. Read `docs/SPEC.md` at the repo root (Part A) first. This app never touches the database and never imports code from `api/`: it uses Supabase only for sign-in and gets all data from the API over HTTP.

### C1. Stack

- Latest stable Next.js (App Router, React Server Components), TypeScript `strict`.
- Tailwind CSS v4 with design tokens declared in `@theme` in `globals.css`.
- `@supabase/ssr` + `supabase-js` for auth only, with session cookies. No table queries. No service-role key anywhere in web/.
- `openapi-typescript` + `openapi-fetch`: `npm run gen:api` reads `../api/openapi.json` and writes `src/lib/api/schema.d.ts`. No running API is needed. The generated file is committed.
- Server Actions with zod for mutations; `useActionState` for form state and errors.
- Native `Intl.DateTimeFormat` and `Intl.NumberFormat` with `timeZone: 'Asia/Jakarta'` and `id-ID`; no date library needed. next-intl for the bilingual UI (C8).
- Recharts for the trend charts, coloured from theme tokens. Playwright for one end-to-end happy path. ESLint + Prettier. `npm run check` = typecheck + lint + build.

### C2. Structure

```text
src/
  app/
    layout.tsx              DM Sans via next/font/google, toasts
    globals.css             @theme tokens (C4); the only file with raw hex values
    (auth)/login/page.tsx
    admin/  layout.tsx page.tsx classes/ students/ invoices/ logbooks/ tutors/ reports/ audit/
    tutor/  layout.tsx page.tsx classes/[id]/ schedule/ logbooks/[classId]/[month]/ earnings/
    student/ layout.tsx page.tsx catalog/ classes/[id]/ invoices/
  components/ui/            design-system primitives (C4)
  features/<domain>/        classes, enrollments, invoices, lessons, logbooks, earnings, reports
    <domain>.service.ts     class: calls ApiClient, returns view models
    <domain>.schema.ts      zod form schemas, checked before the API call
    <domain>.actions.ts     Server Actions = controllers: validate → one service call → revalidatePath
    components/             presentational feature components
  lib/api/
    ApiClient.ts            class over openapi-fetch: base URL, bearer token, error mapping
    schema.d.ts             DTO types generated from ../api/openapi.json
    errors.ts               error code → message key (C8)
  lib/supabase/             server.ts, browser.ts
  lib/format/               money.ts, time.ts (WIB)
  messages/                 en.json, id.json (C8)
  i18n/                     locale resolution (C8)
  middleware.ts             refresh session; no session → /login (use the file name your Next.js version expects)
```

### C3. Data flow and guards

- Server Components fetch through the typed client with the user's access token from the server-side Supabase session.
- Server Actions call the API, then `revalidatePath`. They return `{ ok } | { error: { code, message, fieldErrors } }`.
- `lib/api/errors.ts` maps every API error code from A8 to a user-facing sentence in both languages. `LESSON_OVERLAP` names the conflicting lesson; `LOGBOOK_INCOMPLETE` lists the missing entries.
- Each role layout calls `GET /me` server-side and redirects a wrong role to its own home. This is convenience only; the API is the real guard.
- `datetime-local` inputs are always read as WIB and sent as ISO with an explicit `+07:00` offset, whatever the browser's time zone.

### C4. Design system

```css
@theme {
  --color-navy: #2F3F5F;      /* primary text, sidebar, primary buttons */
  --color-gold: #F1C019;      /* accent, highlights, active states */
  --color-surface: #FAFDFF;   /* page and card background */
  --color-cloud: #E0E2E7;     /* borders */
  --color-muted: #6E7585;     /* muted text */
  --color-success: #0AB848;   /* Paid, Approved */
  --color-danger: #FF2819;    /* destructive, errors */
  --radius-card: 6px;
  --font-sans: var(--font-dm-sans), system-ui, sans-serif;
}
```

- Gold is a background or border with navy text, never text on a light surface, because the contrast fails.
- Focus ring: 2px gold outline with offset. Numbers use `tabular-nums` and right alignment.
- Primitives in `components/ui`: `Button` (primary, accent, ghost, destructive), `Card`, `Badge`, `StatusBadge`, `Table`, `Dialog`, `ConfirmDialog`, `Field`, `Input`, `Select`, `Textarea`, `DateTimeInputWIB`, `Money`, `DateTimeWIB`, `HoursBar`, `EmptyState`, `ErrorState`, `Skeleton`, `PageHeader`, `Sidebar`, `Toast`, `LanguageSwitcher`.
- `StatusBadge` takes a status code and reads its label and `tone` (`neutral`, `accent`, `success`, `danger`, `muted`) from `/meta/codes`. It maps tones to theme tokens, never codes to colours, so no status is hardcoded in the web app. The seeded tones make Paid and Approved success, Submitted gold, Changes requested danger, and Void muted.
- Responsive down to 375px: tutors and students come from WhatsApp and will open this on phones.
- Accessibility: every input has a label, dialogs trap focus, toasts use `aria-live`.

**Brand assets** (taken from the brief PDF): `public/brand/star-generation-logo.png` is the full logo with a dark wordmark, for light surfaces only such as the login page. `public/brand/star-generation-mark.png` is the star alone, for the navy sidebar. `src/app/icon.png` is the 512px app icon. Notices and callouts copy the brief's own pattern: a light surface with a gold left border.

### C5. Pages

**Admin**

- Dashboard: unpaid invoices (count and total), payment claims to verify, logbooks awaiting review, students low on hours, and a classes table with seats and margin.
- Classes: list with archive (D8); create and edit form with live unit economics ("At 2 students: Rp300.000/h revenue vs Rp100.000/h tutor cost, break-even 1 student") and the I3 guard; on edit, a change-impact dialog from `preview-change`.
- Class detail tabs: Overview (profit and loss), Roster (status, hours bar, invoices), Schedule, Logbooks.
- Students: hours left per class; detail page with the ledger.
- Invoices: filters (unpaid, claimed, paid, void); Mark paid (method + reference), Revert (reason), Void (reason).
- Logbook review: entries per lesson beside the earnings preview (date, duration, rate, amount, total). Approve shows the total in its confirmation. Request changes requires a note and allows notes per entry.
- Tutor earnings per month, the audit log, and Settings: every A7.1 value with its allowed range and who changed it last. Also Payouts (generate, mark paid, PDF slip), Refunds, Costs, Forecast with trend charts, an attendance report, and the notification bell. Also Users (create tutor and student accounts, deactivate), lesson reschedule and substitute tutor, and hour adjustments.

**Tutor**

- Home: next lessons, logbooks needing entries, this month's earnings (approved and pending).
- Class detail: schedule and roster names. The only rate shown is the tutor rate.
- Schedule: create a lesson (date, start, end in WIB) and cancel with a reason.
- Logbook month view: ended lessons with entry status, a four-field entry form with a reminder that the whole class reads the logbook (D7), a banner with review notes, and a Submit button that stays disabled with the reason shown until the month is complete.
- Earnings: per-lesson table with status chips, monthly and all-time totals. Payouts with gross, withholding and net, and the PDF slip. Attendance checkboxes in the entry form, and the notification bell. Reschedule a lesson before it starts.

**Student**

- Home: one card per class with hours bar, next lesson, low-balance warning and any invoice due.
- Catalog: open classes with package price and seats left. Enroll confirms the invoice amount first.
- Class detail (paid only): upcoming lessons, hour ledger, approved logbooks by month.
- Invoices: list and detail with simulated bank-transfer instructions clearly labelled as a simulation, and an I've-paid form. A package size picker on enroll and top-up, attendance per lesson, refunds as credit notes, and the notification bell. PDF invoices, receipts and credit notes; account credit shown on the next invoice; password change.

### C6. UX rules

- Every money, approval or destructive action uses `ConfirmDialog` that states the consequence in numbers.
- Every list has an empty state that names the next action. Loading uses Suspense with skeletons; errors use `ErrorState` with retry.
- Times always carry the `WIB` label. Amounts always use `Money`.

**UI quality bar**

- A `/design-system` page, open to every signed-in user, renders each token and each primitive in all its states. ARCHITECTURE.md links to it as the live answer to "how the design system is organised".
- One spacing scale (multiples of 4px), one type scale (12, 14, 16, 20, 24, 32), one page header pattern (title, primary action, filters), and one max content width.
- Every screen has loading, empty, error and success states. Every form shows field errors in place and disables submit while pending.
- Every text and background token pair meets WCAG AA contrast; a unit test checks the pairs.
- Playwright screenshots each role's main pages at 375px and 1280px in both languages. The README shows four of them.
- Microcopy is short and action-first ("Mark as paid" / "Tandai lunas"); money and dates never wrap.

### C7. Docs and working rules

- The root README covers this app too: `web/.env.local` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `API_URL`; `npm run gen:api -w web`; the live URL; a design-system section. ARCHITECTURE.md's design-system section is written from this app.
- ESLint `no-restricted-imports` blocks any import that reaches into `api/`.
- No raw hex values outside `globals.css`. No data fetching in client components unless interaction requires it.
- Same phase rule as the API: `npm run check -w web`, a Conventional Commit, then five plain-language bullets for the human.

### C8. Bilingual UI (English and Bahasa Indonesia)

- Use `next-intl` without locale segments in the URL, so role routes stay `/admin`, `/tutor` and `/student`.
- Locale resolution, first match wins: the user's `preferredLocale` from `/me`, the `NEXT_LOCALE` cookie, `Accept-Language`, then English.
- `LanguageSwitcher` sits in the header and on the login page. Switching sets the cookie and calls `PATCH /me`, so the choice follows the user to other devices.
- Every UI string lives in `src/messages/en.json` and `src/messages/id.json`, grouped by feature (`admin.invoices.markPaid.title`). No hardcoded strings in components.
- Every API error code in A8 has a message in both files. A unit test fails when the two files differ in keys or an error code has no message.
- Dates follow the active locale with `timeZone: 'Asia/Jakarta'`. Money always uses `id-ID` Rupiah. Status labels come from GET /meta/codes (label\_en, label\_id); stored codes are never translated or hardcoded in the web app.
- Write the Indonesian copy the way a local product would ("Tandai lunas", "Minta revisi", "Sisa jam"), not word for word.

### C9. Layering (same shape as the API)

| Layer | Lives in | Rule |
| --- | --- | --- |
| DTO | `lib/api/schema.d.ts`, generated | Components never redefine API shapes by hand |
| Validation | `features/<domain>/<domain>.schema.ts` | Zod checks form input in the Server Action before the API call; the API validates again and stays the authority |
| Repository | `lib/api/ApiClient.ts` | The only code that knows URLs and headers; turns error responses into a typed `ApiError` with the A8 code |
| Service | `features/<domain>/<domain>.service.ts` | One class per domain, constructed with an `ApiClient`; maps DTOs to view models (formatted money, WIB dates, translated status labels) |
| Controller | `features/<domain>/<domain>.actions.ts` | Server Actions stay thin: parse with the schema, call one service method, `revalidatePath`, return `{ ok } \| { error }` |
| View | `app/**/page.tsx` and components | Server Components load data through services; components stay presentational and functional (React), never call `fetch` |

Efficiency:

- Server Components fetch independent data in parallel with `Promise.all`, and React `cache()` dedupes the same call within one request.
- First load renders on the server with no client-side fetching; client components exist only where interaction needs them.
- Lists use the API's pagination; nothing loads a full table into the browser.
- Fonts through `next/font` and images through `next/image`, so there is no layout shift.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
