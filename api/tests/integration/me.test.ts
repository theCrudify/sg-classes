import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Database } from '../../src/core/db/Database.js';
import { appWithDb, hasStack, login, SEEDED, testEnv } from '../helpers/app.js';

// Real tokens from seeded logins against the Supabase stack (CI runs `supabase start`).
describe.skipIf(!hasStack)('/me and /meta/codes with real Supabase tokens', () => {
  const db = new Database(testEnv().DATABASE_URL, 2);
  const app = appWithDb(db);
  afterAll(async () => {
    await db.client.profiles.updateMany({ data: { preferred_locale: null } });
    await db.close();
  });

  it.each([
    [SEEDED.admin, 'admin'],
    [SEEDED.ayu, 'tutor'],
    [SEEDED.citra, 'student'],
  ])('every seeded account signs in: %s is %s', async (email, role) => {
    const res = await request(app)
      .get('/api/v1/me')
      .auth(await login(email), { type: 'bearer' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ email, role });
  });

  it('stores the preferred locale', async () => {
    const token = await login(SEEDED.dimas);
    const patch = await request(app)
      .patch('/api/v1/me')
      .auth(token, { type: 'bearer' })
      .send({ preferredLocale: 'id' });
    expect(patch.status).toBe(200);
    expect(patch.body.preferredLocale).toBe('id');
    const me = await request(app).get('/api/v1/me').auth(token, { type: 'bearer' });
    expect(me.body.preferredLocale).toBe('id');
  });

  it('rejects an unknown body field and an unknown locale with VALIDATION_FAILED', async () => {
    const token = await login(SEEDED.eka);
    for (const body of [{ preferredLocale: 'en', role: 'admin' }, { preferredLocale: 'fr' }]) {
      const res = await request(app).patch('/api/v1/me').auth(token, { type: 'bearer' }).send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    }
  });

  it('serves reference codes with both labels and flags', async () => {
    const res = await request(app)
      .get('/api/v1/meta/codes')
      .auth(await login(SEEDED.citra), { type: 'bearer' });
    expect(res.status).toBe(200);
    const paid = res.body.groups.invoice_statuses.find((c: { code: string }) => c.code === 'paid');
    expect(paid).toMatchObject({
      labelEn: 'Paid',
      labelId: 'Lunas',
      tone: 'success',
      flags: { is_paid: true },
    });
  });

  it.skipIf(!process.env.SUPABASE_ANON_KEY)('scenario 27: sign-ups are refused at the provider', async () => {
    const env = testEnv();
    const res = await fetch(`${env.SUPABASE_URL}/auth/v1/signup`, {
      method: 'POST',
      headers: { apikey: env.SUPABASE_ANON_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'intruder@sg.test', password: 'StarGen#2026' }),
    });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });
});
