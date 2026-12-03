import 'dotenv/config';
import { buildApp } from '../../src/app.js';
import { buildContainer } from '../../src/container.js';
import { loadEnv, type Env } from '../../src/config/env.js';
import type { Database } from '../../src/core/db/Database.js';

/** Env for tests that need no database: the real one when present, else harmless defaults. */
export function testEnv(): Env {
  return loadEnv({
    DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
    SUPABASE_URL: 'http://localhost:54321',
    WEB_ORIGIN: 'http://localhost:3000',
    CRON_SECRET: 'a-long-secret',
    ...process.env,
    NODE_ENV: 'test',
  });
}

export function appWithDb(db: Database) {
  const env = testEnv();
  return buildApp(env, buildContainer(env, { db }));
}

/** True where a migrated database and the Supabase stack are reachable (CI, local dev). */
export const hasStack = Boolean(process.env.DATABASE_URL && process.env.SUPABASE_ANON_KEY);

const tokens = new Map<string, string>();

/** Signs in a seeded user through Supabase Auth and returns a real access token. */
export async function login(email: string, password = 'StarGen#2026'): Promise<string> {
  const cached = tokens.get(email);
  if (cached) return cached;
  const env = testEnv();
  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_ANON_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(`login failed for ${email}: ${res.status} ${await res.text()}`);
  const { access_token } = (await res.json()) as { access_token: string };
  tokens.set(email, access_token);
  return access_token;
}

export const SEEDED = {
  admin: 'admin@sg.test',
  ayu: 'tutor.ayu@sg.test',
  bima: 'tutor.bima@sg.test',
  citra: 'student.citra@sg.test',
  dimas: 'student.dimas@sg.test',
  eka: 'student.eka@sg.test',
} as const;
