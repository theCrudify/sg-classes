import 'dotenv/config';
import { SignJWT } from 'jose';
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

export function appWithDb(db: Database, overrides: Partial<Env> = {}) {
  const env = { ...testEnv(), ...overrides };
  return buildApp(env, buildContainer(env, { db }));
}

/** True where a migrated database is reachable (CI, local dev). */
export const hasStack = Boolean(
  process.env.DATABASE_URL && (process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_JWT_SECRET),
);

export const SEEDED_IDS: Record<string, string> = {
  'admin@sg.test': '00000000-0000-4000-8000-0000000000a1',
  'tutor.ayu@sg.test': '00000000-0000-4000-8000-0000000000b1',
  'tutor.bima@sg.test': '00000000-0000-4000-8000-0000000000b2',
  'student.citra@sg.test': '00000000-0000-4000-8000-0000000000c1',
  'student.dimas@sg.test': '00000000-0000-4000-8000-0000000000c2',
  'student.eka@sg.test': '00000000-0000-4000-8000-0000000000c3',
};

const tokens = new Map<string, string>();

/**
 * Signs in a seeded user through Supabase Auth and returns a real access token (CI). Without an
 * Auth server (local Postgres only) it signs an equivalent HS256 token with the JWT secret.
 */
export async function login(email: string, password = 'StarGen#2026'): Promise<string> {
  const cached = tokens.get(email);
  if (cached) return cached;
  const env = testEnv();
  if (!env.SUPABASE_ANON_KEY) {
    const token = await new SignJWT({ email, role: 'authenticated' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(SEEDED_IDS[email] ?? email)
      .setAudience('authenticated')
      .setIssuer(`${env.SUPABASE_URL}/auth/v1`)
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode(env.SUPABASE_JWT_SECRET));
    tokens.set(email, token);
    return token;
  }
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
