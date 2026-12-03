-- Schema shape and Data API lockdown (A7, A7.1, scenario 7 at the database level).
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

select ok(not exists (
  select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
  where n.nspname = 'app' and t.typtype = 'e'), 'schema app has no ENUM types');
select ok(not exists (select 1 from pg_tables where schemaname = 'app' and not rowsecurity),
  'row level security is on for every app table');
select ok(not exists (select 1 from pg_policies where schemaname = 'app'), 'no RLS policy opens any app table');
select ok(not has_schema_privilege('anon', 'app', 'USAGE'), 'anon cannot use schema app');
select ok(not has_schema_privilege('authenticated', 'app', 'USAGE'), 'authenticated cannot use schema app');
select ok(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'app' and c.relkind = 'r'
    and (has_table_privilege('anon', c.oid, 'SELECT') or has_table_privilege('authenticated', c.oid, 'SELECT'))),
  'client roles hold no SELECT on any app table');

select * from finish();
rollback;
