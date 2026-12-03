import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Database } from '../../src/core/db/Database.js';
import { appWithDb, hasStack, login, SEEDED, testEnv } from '../helpers/app.js';
import { resetDomain, SEED_CLASS, sql } from '../helpers/db.js';
import { monthSlot } from '../helpers/time.js';

describe.skipIf(!hasStack)('packages, attendance and refunds (phase 14)', () => {
  const db = new Database(testEnv().DATABASE_URL, 4);
  const app = appWithDb(db);
  const as = async (email: string) => ({ Authorization: `Bearer ${await login(email)}` });

  async function package24(): Promise<string> {
    const res = await request(app)
      .post(`/api/v1/admin/classes/${SEED_CLASS}/packages`)
      .set(await as(SEEDED.admin))
      .send({ hours: 24 });
    return res.body.items.find((p: { hours: number }) => p.hours === 24).id;
  }
  async function paid(email: string, packageId?: string) {
    const { body } = await request(app)
      .post('/api/v1/student/enrollments')
      .set(await as(email))
      .send({ classId: SEED_CLASS, packageId });
    await request(app)
      .post(`/api/v1/admin/invoices/${body.invoice.id}/mark-paid`)
      .set(await as(SEEDED.admin))
      .send({ method: 'cash', reference: 'R' });
    await sql(
      db,
      `update app.enrollments set activated_at = now() - interval '90 days' where id = '${body.enrollment.id}'`,
    );
    return body.enrollment.id as string;
  }

  beforeEach(async () => {
    await resetDomain(db);
    await sql(db, `delete from app.class_packages where class_id = '${SEED_CLASS}' and hours <> 12`);
  });
  afterAll(async () => {
    await resetDomain(db);
    await db.close();
  });

  it('scenario 35: an unoffered package is 422 PACKAGE_NOT_OFFERED; an offered one invoices exactly its hours', async () => {
    const citra = await as(SEEDED.citra);
    const bad = await request(app)
      .post('/api/v1/student/enrollments')
      .set(citra)
      .send({ classId: SEED_CLASS, packageId: '00000000-0000-4000-8000-00000000dead' });
    expect(bad.status).toBe(422);
    expect(bad.body.error.code).toBe('PACKAGE_NOT_OFFERED');
    const id = await package24();
    const catalog = await request(app).get('/api/v1/student/catalog').set(citra);
    expect(
      catalog.body.items[0].packages.map((p: { hours: number; price: number }) => [p.hours, p.price]),
    ).toEqual([
      [12, 1800000],
      [24, 3600000],
    ]);
    const ok = await request(app)
      .post('/api/v1/student/enrollments')
      .set(citra)
      .send({ classId: SEED_CLASS, packageId: id });
    expect(ok.body.invoice).toMatchObject({ hours: 24, amount: 3600000 });
  });

  it('a student tops up with a chosen package, replacing the automatic top-up', async () => {
    const enrollmentId = await paid(SEEDED.citra);
    await sql(
      db,
      `insert into app.hour_ledger (enrollment_id, kind, delta_minutes, rate_snapshot) values ('${enrollmentId}', 'adjustment', -600, 0)`,
    );
    await request(app).get('/api/v1/internal/settle').set('Authorization', `Bearer ${testEnv().CRON_SECRET}`);
    const id = await package24();
    const res = await request(app)
      .post(`/api/v1/student/enrollments/${enrollmentId}/top-up`)
      .set(await as(SEEDED.citra))
      .send({ packageId: id });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ kind: 'top_up', hours: 24, amount: 3600000 });
    const open = await db.client.invoices.findMany({ where: { enrollment_id: enrollmentId, is_open: true } });
    expect(open).toHaveLength(1);
  });

  it('scenario 36: 6 of 12 hours used; refund 3 hours = Rp450,000 credit note and 3 hours left; 4 more is refused', async () => {
    const enrollmentId = await paid(SEEDED.citra);
    await sql(
      db,
      `insert into app.hour_ledger (enrollment_id, kind, delta_minutes, rate_snapshot) values ('${enrollmentId}', 'adjustment', -360, 0)`,
    );
    const admin = await as(SEEDED.admin);
    const cn = await request(app)
      .post(`/api/v1/admin/enrollments/${enrollmentId}/refunds`)
      .set(admin)
      .send({ minutes: 180, reason: 'Moving to Surabaya' });
    expect(cn.status).toBe(201);
    expect(cn.body).toMatchObject({ amount: 450000, minutes: 180, status: 'pending' });
    expect(cn.body.number).toMatch(/^CN-\d{4}-\d{5}$/);
    const card = await request(app)
      .get('/api/v1/student/classes')
      .set(await as(SEEDED.citra));
    expect(card.body.items[0].balanceMinutes).toBe(180);
    const more = await request(app)
      .post(`/api/v1/admin/enrollments/${enrollmentId}/refunds`)
      .set(admin)
      .send({ minutes: 240, reason: 'Again' });
    expect(more.status).toBe(409);
    expect(more.body.error.code).toBe('REFUND_EXCEEDS_BALANCE');
    const paidOut = await request(app)
      .post(`/api/v1/admin/refunds/${cn.body.id}/mark-paid`)
      .set(admin)
      .send({ reference: 'TRF-OUT-1' });
    expect(paidOut.body).toMatchObject({ status: 'paid', paymentRef: 'TRF-OUT-1' });
    const mine = await request(app)
      .get('/api/v1/student/refunds')
      .set(await as(SEEDED.citra));
    expect(mine.body.items[0].number).toBe(cn.body.number);
    const report = await request(app).get('/api/v1/admin/reports/profitability').set(admin);
    expect(report.body.items[0].revenue).toBe(1800000 - 450000);
  });

  it('scenario 37: an absence changes no debit; the student and the admin see it', async () => {
    const enrollmentId = await paid(SEEDED.citra);
    const lesson = (
      await request(app)
        .post(`/api/v1/tutor/classes/${SEED_CLASS}/lessons`)
        .set(await as(SEEDED.ayu))
        .send(monthSlot(1, 5))
    ).body;
    const marks = await request(app)
      .put(`/api/v1/tutor/lessons/${lesson.id}/attendance`)
      .set(await as(SEEDED.ayu))
      .send({ records: [{ enrollmentId, present: false, note: 'Sick' }] });
    expect(marks.body.items[0]).toMatchObject({ studentName: 'Citra Dewi', present: false });
    const detail = await request(app)
      .get(`/api/v1/student/classes/${SEED_CLASS}`)
      .set(await as(SEEDED.citra));
    expect(detail.body.balanceMinutes).toBe(630);
    expect(detail.body.lessons.find((l: { id: string }) => l.id === lesson.id).attended).toBe(false);
    const report = await request(app)
      .get(`/api/v1/admin/classes/${SEED_CLASS}/attendance`)
      .set(await as(SEEDED.admin));
    expect(report.body.items[0].marks[0]).toMatchObject({ present: false, note: 'Sick' });
    const view = await request(app)
      .get(`/api/v1/tutor/classes/${SEED_CLASS}/logbooks/${lesson.month}`)
      .set(await as(SEEDED.ayu));
    expect(view.body.lessons[0].attendance[0].present).toBe(false);
  });

  it('feature flags gate the extension routes', async () => {
    await sql(db, `update app.app_settings set value = 'false' where key = 'feature_refunds'`);
    const env = testEnv();
    const fresh = appWithDb(db); // new container: settings cache starts empty
    const res = await request(fresh)
      .get('/api/v1/admin/refunds')
      .set(await as(SEEDED.admin));
    await sql(db, `update app.app_settings set value = 'true' where key = 'feature_refunds'`);
    expect(env).toBeDefined();
    expect(res.status).toBe(404);
  });
});
