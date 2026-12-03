import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { buildApp } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';
import type { Database } from '../../src/core/db/Database.js';

const env = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  SUPABASE_URL: 'http://localhost:54321',
  WEB_ORIGIN: 'http://localhost:3000',
  CRON_SECRET: 'a-long-secret',
});

function fakeDb(ok: boolean): Database {
  return { ping: async () => (ok ? undefined : Promise.reject(new Error('down'))) } as unknown as Database;
}

describe('GET /health', () => {
  it('reports ok when the database answers', async () => {
    const res = await request(buildApp({ env, db: fakeDb(true) })).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'ok' });
  });

  it('reports 503 when the database is down', async () => {
    const res = await request(buildApp({ env, db: fakeDb(false) })).get('/health');
    expect(res.status).toBe(503);
  });

  it('returns the error shape for unknown routes', async () => {
    const res = await request(buildApp({ env, db: fakeDb(true) })).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
