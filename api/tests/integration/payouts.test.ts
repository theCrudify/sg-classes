import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Database } from '../../src/core/db/Database.js';
import { appWithDb, hasStack, login, SEEDED, testEnv } from '../helpers/app.js';
import { resetDomain, SEED_CLASS, sql } from '../helpers/db.js';
import { monthKey, monthSlot } from '../helpers/time.js';

describe.skipIf(!hasStack)('payouts and payslips (phase 16)', () => {
  const db = new Database(testEnv().DATABASE_URL, 4);
  const app = appWithDb(db);
  const as = async (email: string) => ({ Authorization: `Bearer ${await login(email)}` });
  const ENTRY = { topic: 'Primes', activities: 'Sieve', observation: 'Kept pace', recommendation: 'Set A' };
  const binary = ((res: NodeJS.ReadableStream, cb: (err: Error | null, body: Buffer) => void) => {
    const chunks: Buffer[] = [];
    res.on('data', (c: Buffer) => chunks.push(c));
    res.on('end', () => cb(null, Buffer.concat(chunks)));
  }) as unknown as Parameters<request.Test['parse']>[0];

  /** Two 90-minute lessons last month with entries, submitted; approved unless told not to. */
  async function lastMonth(approve: boolean) {
    const ayu = await as(SEEDED.ayu);
    let logbookId = '';
    for (const day of [5, 12]) {
      const lesson = (
        await request(app)
          .post(`/api/v1/tutor/classes/${SEED_CLASS}/lessons`)
          .set(ayu)
          .send(monthSlot(1, day))
      ).body;
      logbookId = (await request(app).put(`/api/v1/tutor/lessons/${lesson.id}/entry`).set(ayu).send(ENTRY))
        .body.id;
    }
    await request(app).post(`/api/v1/tutor/logbooks/${logbookId}/submit`).set(ayu);
    if (approve)
      await request(app)
        .post(`/api/v1/admin/logbooks/${logbookId}/approve`)
        .set(await as(SEEDED.admin));
    return logbookId;
  }

  beforeEach(() => resetDomain(db));
  afterAll(async () => {
    await resetDomain(db);
    await db.close();
  });

  it('scenario 39: refused while a logbook is unapproved; then gross = approved earnings, one row per tutor', async () => {
    const logbookId = await lastMonth(false);
    const admin = await as(SEEDED.admin);
    const open = await request(app)
      .post('/api/v1/admin/payouts')
      .set(admin)
      .send({ month: monthKey(1) });
    expect(open.status).toBe(409);
    expect(open.body.error.code).toBe('PAYOUT_MONTH_OPEN');
    await request(app).post(`/api/v1/admin/logbooks/${logbookId}/approve`).set(admin);
    const first = await request(app)
      .post('/api/v1/admin/payouts')
      .set(admin)
      .send({ month: monthKey(1) });
    expect(first.body.items).toEqual([
      expect.objectContaining({ tutorName: 'Ayu Lestari', gross: 300000, lessons: 2, minutes: 180 }),
    ]);
    await request(app)
      .post('/api/v1/admin/payouts')
      .set(admin)
      .send({ month: monthKey(1) });
    expect(await db.client.tutor_payouts.count()).toBe(1);
  });

  it('scenario 40: 250 bp on Rp300,000 = Rp7,500 withheld, Rp292,500 net; the slip downloads for that tutor only', async () => {
    await lastMonth(true);
    const admin = await as(SEEDED.admin);
    await request(app)
      .patch('/api/v1/admin/settings')
      .set(admin)
      .send({ key: 'tutor_withholding_rate_bp', value: 250 });
    const { body } = await request(app)
      .post('/api/v1/admin/payouts')
      .set(admin)
      .send({ month: monthKey(1) });
    expect(body.items[0]).toMatchObject({
      gross: 300000,
      withholdingRateBp: 250,
      withholding: 7500,
      net: 292500,
      status: 'draft',
    });
    const id = body.items[0].id;
    // A later settings change never alters a generated payout.
    await request(app)
      .patch('/api/v1/admin/settings')
      .set(admin)
      .send({ key: 'tutor_withholding_rate_bp', value: 500 });
    const mine = await request(app)
      .get('/api/v1/tutor/payouts')
      .set(await as(SEEDED.ayu));
    expect(mine.body.items[0].withholding).toBe(7500);
    const slip = await request(app)
      .get(`/api/v1/payouts/${id}/slip.pdf`)
      .set(await as(SEEDED.ayu))
      .buffer(true)
      .parse(binary);
    expect(slip.status).toBe(200);
    expect(slip.headers['content-type']).toBe('application/pdf');
    expect((slip.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    expect(
      (
        await request(app)
          .get(`/api/v1/payouts/${id}/slip.pdf`)
          .set(await as(SEEDED.bima))
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .get(`/api/v1/payouts/${id}/slip.pdf`)
          .set(await as(SEEDED.citra))
      ).status,
    ).toBe(403);
    const paid = await request(app)
      .post(`/api/v1/admin/payouts/${id}/mark-paid`)
      .set(admin)
      .send({ reference: 'TRF-PAY-1' });
    expect(paid.body).toMatchObject({ status: 'paid', paymentRef: 'TRF-PAY-1' });
    await expect(sql(db, `update app.tutor_payouts set net = 1 where id = '${id}'`)).rejects.toThrow();
    const inbox = await request(app)
      .get('/api/v1/me/notifications')
      .set(await as(SEEDED.ayu));
    expect(inbox.body.items[0]).toMatchObject({ kind: 'payout_paid', payload: { amount: 'Rp292.500' } });
  });
});
