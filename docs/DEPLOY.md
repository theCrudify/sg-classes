# Deployment

## Part F — Deployment (`docs/DEPLOY.md`)

Production runs as two Vercel projects built from the one repo, plus Supabase, all in Singapore. Vercel runs each app as serverless functions with no always-on process, so correctness lives in request-time settlement and the cron only tidies statuses.

| Piece             | Host                                                          | Why                                                                                      |
| ----------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Database and Auth | Supabase hosted project, Singapore region                     | Closest Supabase region to users in WIB                                                  |
| API (`api/`)      | Vercel project, root directory `api/`, function region `sin1` | Express runs as one Vercel Function with zero configuration and scales to zero when idle |
| Web (`web/`)      | Vercel project, root directory `web/`, function region `sin1` | Native Next.js host with a preview deploy on every push                                  |

1. **Supabase**: create the project in Singapore, `supabase link`, apply migrations with `supabase db push`, then run the base seed once with `psql "$SESSION_DATABASE_URL" -f supabase/seed.sql`. Turn sign-ups off in Auth settings. Never run `supabase db reset --linked` against production: it wipes the data.
2. If the hosted project refuses inserts into the `auth` schema, create the six users with a one-off Admin API script (`npm run seed:users`, service-role key read from the shell, never committed) and keep `seed.sql` for everything else.
3. **Demo data** goes to production only if wanted, once, with `npm run seed:demo` pointed at the production session URL.
4. **API project**: root directory `api/`. Vercel detects Express from `app.ts`, which exports the app without calling `listen`. Env: `DATABASE_URL` (transaction pooler), `SUPABASE_URL`, `WEB_ORIGIN` (the web project's production URL), `CRON_SECRET`. `GET /health` also pings the database.
5. **Database connections**: every serverless instance opens its own, so the API uses Supabase's transaction-mode pooler (port 6543) with `max` 1–3 per instance and SSL on. That mode keeps no session state, so the code uses only `pg_try_advisory_xact_lock` and `SET LOCAL` inside transactions, and no named prepared statements. Prisma runs through the `@prisma/adapter-pg` driver adapter, which uses node-postgres' unnamed statements, so no `?pgbouncer=true` flag is needed; `prisma generate` runs in the build and needs no database. The session-mode URL (port 5432) is only for migrations and seeding from a laptop.
6. **Scheduled settlement**: `api/vercel.json` declares a Vercel Cron on `/internal/settle`, once a day because Hobby allows no more. Vercel sends `Authorization: Bearer $CRON_SECRET`. Reads settle first, so nothing depends on this run. For 5-minute tidying, Supabase pg\_cron with pg\_net can call the same endpoint.
7. **Web project**: root directory `web/`. Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (the publishable key on newer projects) and `API_URL` (the API project's production URL). `schema.d.ts` is committed, so the build never calls the API.
8. **Monorepo builds**: turn on Vercel's option to skip deployments for unaffected projects, so a commit that touches only `web/` does not redeploy the API.
9. **Smoke test** after every deploy: `npm run smoke -w api -- --base-url <api url>` signs in as each seeded role and calls read-only endpoints. It never writes.
10. **Secrets** live only in Vercel and Supabase settings. The seeded logins are public in the README, so production holds demo data only. Vercel Hobby is for personal, non-commercial use: a real launch moves both projects to Pro.

**PDF assets**: payslips and documents embed `api/assets` (logo, DM Sans). The API project's Vercel settings must include that folder in the function bundle (`includeFiles: "assets/**"`).

**Notifications in production**: email needs `RESEND_API_KEY` and `EMAIL_FROM` on a verified domain; WhatsApp needs `WHATSAPP_API_URL` and `WHATSAPP_API_KEY` from the company's provider account. Without them those channels stay disabled and in-app notifications still work. Event notifications go out right after each commit; time-based reminders ride the scheduled run, so on Vercel Hobby they go out once a day, and pg\_cron or Vercel Pro gives finer timing.
