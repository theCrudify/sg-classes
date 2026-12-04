import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Database } from '../../src/core/db/Database.js';
import { appWithDb, hasStack, login, SEEDED, SEEDED_IDS, testEnv } from '../helpers/app.js';
import { resetDomain, SEED_CLASS, sql } from '../helpers/db.js';

/** Invoices, credit notes and payouts are searched, sorted and paged by the API, not the browser. */
describe.skipIf(!hasStack)('server-side lists: money', () => {
  const db = new Database(testEnv().DATABASE_URL, 4);
  const app = appWithDb(db);
  const as = async (email: string) => ({ Authorization: `Bearer ${await login(email)}` });

  beforeEach(() => resetDomain(db));
  afterAll(async () => {
    await resetDomain(db);
    await db.close();
  });

  async function enroll(email: string) {
    const { body } = await request(app)
      .post('/api/v1/student/enrollments')
      .set(await as(email))
      .send({ classId: SEED_CLASS });
    return body as { invoice: { id: string; number: string }; enrollment: { id: string } };
  }

  it('admin invoices: search by student, keep the status filter, sort and page', async () => {
    const citra = await enroll(SEEDED.citra);
    await enroll(SEEDED.dimas);
    const admin = await as(SEEDED.admin);
    const get = (qs: string) => request(app).get(`/api/v1/admin/invoices?${qs}`).set(admin);

    const found = await get('q=citra');
    expect(found.status).toBe(200);
    expect(found.body).toMatchObject({ total: 1, page: 1, limit: 10 });
    expect(found.body.items[0].id).toBe(citra.invoice.id);
    expect((await get(`q=${citra.invoice.number}`)).body.total).toBe(1);

    const sorted = await get('status=unpaid&sort=student&dir=desc');
    expect(sorted.body.items.map((i: { studentName: string }) => i.studentName)).toEqual([
      'Dimas Saputra',
      'Citra Dewi',
    ]);
    expect((await get('status=paid')).body.total).toBe(0);
    expect((await get('claimed=true')).body.total).toBe(0);

    const page2 = await get('sort=number&dir=asc&limit=1&page=2');
    expect(page2.body).toMatchObject({ total: 2, page: 2, limit: 1 });
    expect(page2.body.items).toHaveLength(1);

    expect((await get('sort=password')).status).toBe(400);
    expect((await get('cursor=abc')).status).toBe(400);
  });

  it('admin refunds: search, sort and page credit notes', async () => {
    const admin = await as(SEEDED.admin);
    for (const email of [SEEDED.citra, SEEDED.dimas]) {
      const { invoice, enrollment } = await enroll(email);
      await request(app)
        .post(`/api/v1/admin/invoices/${invoice.id}/mark-paid`)
        .set(admin)
        .send({ method: 'cash', reference: 'R' });
      const cn = await request(app)
        .post(`/api/v1/admin/enrollments/${enrollment.id}/refunds`)
        .set(admin)
        .send({ minutes: email === SEEDED.citra ? 60 : 120, reason: `Refund ${email}` });
      expect(cn.status).toBe(201);
    }
    const get = (qs: string) => request(app).get(`/api/v1/admin/refunds?${qs}`).set(admin);

    const found = await get('q=dimas');
    expect(found.body).toMatchObject({ total: 1, page: 1, limit: 10 });
    expect(found.body.items[0].studentName).toBe('Dimas Saputra');

    const byHours = await get('sort=hours&dir=desc');
    expect(byHours.body.items.map((r: { minutes: number }) => r.minutes)).toEqual([120, 60]);

    const page2 = await get('sort=amount&dir=asc&limit=1&page=2');
    expect(page2.body).toMatchObject({ total: 2, page: 2, limit: 1 });
    expect(page2.body.items[0].minutes).toBe(120);

    expect((await get('sort=reason')).status).toBe(400);
  });

  it('payouts: admin by month and tutor history, searched, sorted and paged', async () => {
    const ayu = SEEDED_IDS[SEEDED.ayu];
    const bima = SEEDED_IDS[SEEDED.bima];
    await sql(
      db,
      `insert into app.tutor_payouts (tutor_id, month, gross, withholding_rate_bp, withholding, net, lessons, minutes)
       values ('${ayu}', '2026-09-01', 300000, 0, 0, 300000, 2, 180),
              ('${bima}', '2026-09-01', 100000, 0, 0, 100000, 1, 60),
              ('${ayu}', '2026-10-01', 200000, 0, 0, 200000, 1, 90)`,
    );
    const admin = await as(SEEDED.admin);
    const get = (qs: string) => request(app).get(`/api/v1/admin/payouts?${qs}`).set(admin);

    const month = await get('month=2026-09');
    expect(month.body).toMatchObject({ total: 2, page: 1, limit: 10 });
    expect(month.body.items.map((p: { tutorName: string }) => p.tutorName)).toEqual([
      'Ayu Lestari',
      'Bima Pratama',
    ]);
    expect((await get('month=2026-09&sort=net&dir=asc')).body.items[0].tutorName).toBe('Bima Pratama');
    expect((await get('q=bima')).body.total).toBe(1);
    expect((await get('sort=password')).status).toBe(400);

    const tutor = await as(SEEDED.ayu);
    const mine = (qs: string) => request(app).get(`/api/v1/tutor/payouts?${qs}`).set(tutor);
    const history = await mine('');
    expect(history.body).toMatchObject({ total: 2, page: 1, limit: 10 });
    expect(history.body.items.map((p: { month: string }) => p.month)).toEqual(['2026-10', '2026-09']);
    expect((await mine('month=2026-09')).body.items).toEqual([expect.objectContaining({ gross: 300000 })]);
    const page2 = await mine('sort=gross&dir=asc&limit=1&page=2');
    expect(page2.body).toMatchObject({ total: 2, page: 2, limit: 1 });
    expect(page2.body.items[0].gross).toBe(300000);
    expect((await mine('sort=tutor')).status).toBe(400);
  });
});
