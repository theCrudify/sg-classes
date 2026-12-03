import { describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Database } from '../../src/core/db/Database.js';
import { appWithDb } from '../helpers/app.js';

function fakeDb(ok: boolean): Database {
  return {
    client: {},
    ping: async () => (ok ? undefined : Promise.reject(new Error('down'))),
  } as unknown as Database;
}

describe('GET /health', () => {
  it('reports ok when the database answers', async () => {
    const res = await request(appWithDb(fakeDb(true))).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'ok' });
  });

  it('reports 503 when the database is down', async () => {
    expect((await request(appWithDb(fakeDb(false))).get('/health')).status).toBe(503);
  });

  it('returns the error shape for unknown routes', async () => {
    const res = await request(appWithDb(fakeDb(true))).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('serves the OpenAPI document without a token', async () => {
    const res = await request(appWithDb(fakeDb(true))).get('/api/v1/openapi.json');
    expect(res.status).toBe(200);
    expect(res.body.paths['/me']).toBeDefined();
  });

  it('refuses API routes without a token', async () => {
    const res = await request(appWithDb(fakeDb(true))).get('/api/v1/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
});
