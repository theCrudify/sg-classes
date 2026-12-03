#!/usr/bin/env node
// Run without Docker: a user-owned Postgres cluster (no sudo) plus scripts/local/auth.mjs in
// place of the Supabase stack. Development convenience only; CI and production use Supabase.
//
//   node scripts/local/setup.mjs          create/start the cluster, reset the database, write env files
//   node scripts/local/setup.mjs --start  only start the cluster
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import pg from 'pg';

const root = path.resolve(import.meta.dirname, '../..');
const dataDir = process.env.SG_PGDATA ?? path.resolve(root, '../.sg-pgdata');
const port = Number(process.env.SG_PGPORT ?? 54329);
const db = 'sg_classes';
const admin = `postgresql://postgres@127.0.0.1:${port}/postgres`;
const url = `postgresql://postgres@127.0.0.1:${port}/${db}`;

function pgBin(name) {
  for (const v of ['18', '17', '16']) {
    const p = `/usr/lib/postgresql/${v}/bin/${name}`;
    if (existsSync(p)) return p;
  }
  return name; // on PATH (macOS/Homebrew, Windows)
}

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

// 1. A cluster owned by this user, on TCP only (unix socket paths can be too long).
if (!existsSync(path.join(dataDir, 'PG_VERSION'))) {
  mkdirSync(dataDir, { recursive: true });
  execFileSync(pgBin('initdb'), ['-D', dataDir, '-U', 'postgres', '--auth=trust', '-E', 'UTF8'], { stdio: 'ignore' });
  console.log(`✔ created a Postgres cluster in ${dataDir}`);
}
const running = spawnSync(pgBin('pg_ctl'), ['-D', dataDir, 'status'], { stdio: 'ignore' }).status === 0;
if (!running) {
  const r = spawnSync(
    pgBin('pg_ctl'),
    ['-D', dataDir, '-l', path.join(dataDir, 'server.log'), '-o', `-p ${port} -k '' -c timezone=UTC`, '-w', 'start'],
    { stdio: 'ignore' },
  );
  if (r.status !== 0) fail(`Postgres did not start; see ${path.join(dataDir, 'server.log')}`);
  console.log(`✔ Postgres running on 127.0.0.1:${port}`);
}
if (process.argv.includes('--start')) process.exit(0);

async function run(connection, sql) {
  // One connection per file: the auth dump sets an empty search_path for its session.
  const client = new pg.Client({ connectionString: connection });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

// 2. Fresh database: roles and extensions Supabase provides, the auth schema, then the repo's SQL.
await run(admin, `drop database if exists ${db} with (force)`);
await run(admin, `create database ${db}`);
for (const role of ['anon', 'authenticated', 'service_role']) {
  await run(admin, `do $$ begin create role ${role} nologin; exception when duplicate_object then null; end $$`);
}
await run(
  url,
  `create schema extensions;
   create extension pgcrypto with schema extensions;
   create extension "uuid-ossp" with schema extensions;
   alter database ${db} set search_path = public, extensions;`,
);
await run(url, readFileSync(path.join(root, 'scripts/local/supabase-auth.sql'), 'utf8'));
const migrations = readdirSync(path.join(root, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort();
for (const f of migrations) await run(url, readFileSync(path.join(root, 'supabase/migrations', f), 'utf8'));
await run(url, readFileSync(path.join(root, 'supabase/seed.sql'), 'utf8'));
console.log(`✔ database ${db}: ${migrations.length} migrations and the base seed`);

// 3. Env files pointing at the local auth server (scripts/local/auth.mjs on :54321).
const jwtSecret = `local-${randomBytes(24).toString('hex')}`;
const serviceKey = `local-service-${randomBytes(12).toString('hex')}`;
const authUrl = 'http://127.0.0.1:54321';
const write = (file, lines) => {
  writeFileSync(path.join(root, file), `${lines.join('\n')}\n`);
  console.log(`✔ wrote ${file}`);
};
write('api/.env', [
  'NODE_ENV=development',
  'PORT=4000',
  `DATABASE_URL=${url}`,
  `SUPABASE_URL=${authUrl}`,
  `SUPABASE_JWT_SECRET=${jwtSecret}`,
  'SUPABASE_ANON_KEY=local-anon-key',
  `SUPABASE_SERVICE_ROLE_KEY=${serviceKey}`,
  'WEB_ORIGIN=http://localhost:3000',
  `CRON_SECRET=local-cron-${randomBytes(12).toString('hex')}`,
]);
write('web/.env.local', [`NEXT_PUBLIC_SUPABASE_URL=${authUrl}`, 'NEXT_PUBLIC_SUPABASE_ANON_KEY=local-anon-key', 'API_URL=http://localhost:4000']);

console.log('\nNext: node scripts/local/auth.mjs   (login server on :54321)');
console.log('      npm run dev                     (api :4000, web :3000)\n');
