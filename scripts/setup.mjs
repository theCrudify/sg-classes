#!/usr/bin/env node
// One-command local setup. Plain Node (no shell features) so it runs on Windows, macOS and Linux.
import { execSync, spawnSync } from 'node:child_process';
import { writeFileSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const isWin = process.platform === 'win32';

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

function has(cmd, args = ['--version']) {
  const r = spawnSync(cmd, args, { stdio: 'ignore', shell: isWin });
  return r.status === 0;
}

function run(cmd) {
  console.log(`\n$ ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
}

// 1. Prerequisites, each with its own message.
const major = Number(process.versions.node.split('.')[0]);
if (major < 22) fail(`Node 22 or newer is required (found ${process.versions.node}). Run "nvm use" in the repo root.`);
if (!has('docker', ['info'])) fail('Docker is not running. Start Docker Desktop (or the docker service) and run "npm run setup" again.');
if (!has('supabase')) fail('Supabase CLI not found. Install it: https://supabase.com/docs/guides/local-development/cli/getting-started');

// 2. Dependencies for both workspaces.
run('npm ci');

// 3. Local Supabase stack.
run('supabase start');

// 4. Env files from the running stack.
const status = execSync('supabase status -o env', { encoding: 'utf8' });
const env = Object.fromEntries(
  status
    .split(/\r?\n/)
    .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
const need = ['API_URL', 'DB_URL', 'ANON_KEY', 'JWT_SECRET'];
for (const k of need) if (!env[k]) fail(`"supabase status" did not report ${k}. Is the stack healthy?`);

if (!existsSync('api/.env')) {
  writeFileSync(
    'api/.env',
    [
      'NODE_ENV=development',
      'PORT=4000',
      `DATABASE_URL=${env.DB_URL}`,
      `SUPABASE_URL=${env.API_URL}`,
      `SUPABASE_JWT_SECRET=${env.JWT_SECRET}`,
      `SUPABASE_ANON_KEY=${env.ANON_KEY}`,
      `SUPABASE_SERVICE_ROLE_KEY=${env.SERVICE_ROLE_KEY ?? ''}`,
      'WEB_ORIGIN=http://localhost:3000',
      `CRON_SECRET=${randomBytes(24).toString('hex')}`,
      '',
    ].join('\n'),
  );
  console.log('✔ wrote api/.env');
}
if (!existsSync('web/.env.local')) {
  writeFileSync(
    'web/.env.local',
    [
      `NEXT_PUBLIC_SUPABASE_URL=${env.API_URL}`,
      `NEXT_PUBLIC_SUPABASE_ANON_KEY=${env.ANON_KEY}`,
      'API_URL=http://localhost:4000',
      '',
    ].join('\n'),
  );
  console.log('✔ wrote web/.env.local');
}

// 5. Schema + base seed.
run('supabase db reset');

console.log('\n✔ Setup complete. Run "npm run dev" (api :4000, web :3000).');
