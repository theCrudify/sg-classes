import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Database } from '../../src/core/db/Database.js';
import { appWithDb, hasStack, login, SEEDED, SEEDED_IDS, testEnv } from '../helpers/app.js';
import { resetDomain, SEED_CLASS, sql } from '../helpers/db.js';
import { slot } from '../helpers/time.js';

const BIMA = SEEDED_IDS[SEEDED.bima]!;

describe.skipIf(!hasStack)('accounts, reschedules, credits, adjustments and documents (phase 18)', () => {
  const db = new Database(testEnv().DATABASE_URL, 4);
  const app = appWithDb(db);
  const as = async (email: string) => ({ Authorization: `Bearer ${await login(email)}` });
  const schedule = async (times: { startsAt: string; endsAt: string }) =>
    (
      await request(app)
        .post(`/api/v1/tutor/classes/${SEED_CLASS}/lessons`)
        .set(await as(SEEDED.ayu))
        .send(times)
    ).body;
  async function paid(email: string, classId = SEED_CLASS) {
    const { body } = await request(app)
      .post('/api/v1/student/enrollments')
      .set(await as(email))
      .send({ classId });
    await request(app)
      .post(`/api/v1/admin/invoices/${body.invoice.id}/mark-paid`)
      .set(await as(SEEDED.admin))
      .send({ method: 'cash', reference: 'R' });
    await sql(
      db,
      `update app.enrollments set activated_at = now() - interval '90 days' where id = '${body.enrollment.id}'`,
    );
    return { enrollmentId: body.enrollment.id as string, invoiceId: body.invoice.id as string };
  }
  const binary = ((res: NodeJS.ReadableStream, cb: (err: Error | null, body: Buffer) => void) => {
    const chunks: Buffer[] = [];
    res.on('data', (c: Buffer) => chunks.push(c));
    res.on('end', () => cb(null, Buffer.concat(chunks)));
  }) as unknown as Parameters<request.Test['parse']>[0];

  beforeEach(() => resetDomain(db));
  afterAll(async () => {
    await resetDomain(db);
    await db.close();
  });

  it('scenario 43: rescheduling onto another own lesson is LESSON_OVERLAP; a free slot moves it and students are told', async () => {
    await paid(SEEDED.citra);
    const a = await schedule(slot(48, 90));
    const b = await schedule(slot(72, 90));
    const ayu = await as(SEEDED.ayu);
    const clash = await request(app)
      .patch(`/api/v1/tutor/lessons/${b.id}`)
      .set(ayu)
      .send({ startsAt: a.startsAt, endsAt: a.endsAt });
    expect(clash.status).toBe(409);
    expect(clash.body.error.code).toBe('LESSON_OVERLAP');
    const free = slot(96, 90);
    const moved = await request(app).patch(`/api/v1/tutor/lessons/${b.id}`).set(ayu).send(free);
    expect(moved.status).toBe(200);
    expect(moved.body.startsAt).toBe(free.startsAt);
    const inbox = await request(app)
      .get('/api/v1/me/notifications')
      .set(await as(SEEDED.citra));
    expect(
      inbox.body.items.some(
        (n: { kind: string; payload: { change?: string } }) =>
          n.kind === 'lesson_changed' && n.payload.change === 'rescheduled',
      ),
    ).toBe(true);
  });

  it('scenario 44: Bima substitutes one of Ayu’s lessons; after approval Bima earns it, Ayu the rest; Bima still cannot open the class', async () => {
    const ayu = await as(SEEDED.ayu);
    const sub = slot(30, 90);
    const own = await schedule(sub);
    await schedule(slot(54, 90));
    const changed = await request(app)
      .patch(`/api/v1/admin/lessons/${own.id}`)
      .set(await as(SEEDED.admin))
      .send({ tutorId: BIMA });
    expect(changed.body).toMatchObject({ tutorName: 'Bima Pratama' });
    // Time travel so both lessons ended last month and the month can close.
    await sql(
      db,
      `update app.lessons set starts_at = starts_at - interval '40 days', ends_at = ends_at - interval '40 days' where status = 'scheduled'`,
    );
    const lessons = await db.client.lessons.findMany({
      select: { id: true, tutor_id: true },
      orderBy: { starts_at: 'asc' },
    });
    const entry = { topic: 'T', activities: 'A', observation: 'O', recommendation: 'R' };
    const bima = await as(SEEDED.bima);
    let logbookId = '';
    for (const l of lessons) {
      const who = l.tutor_id === BIMA ? bima : ayu;
      const res = await request(app).put(`/api/v1/tutor/lessons/${l.id}/entry`).set(who).send(entry);
      expect(res.status).toBe(200);
      logbookId = res.body.id;
    }
    expect((await request(app).post(`/api/v1/tutor/logbooks/${logbookId}/submit`).set(ayu)).status).toBe(200);
    const approved = await request(app)
      .post(`/api/v1/admin/logbooks/${logbookId}/approve`)
      .set(await as(SEEDED.admin));
    expect(approved.body.earnings.lines.map((l: { tutorName: string }) => l.tutorName).sort()).toEqual([
      'Ayu Lestari',
      'Bima Pratama',
    ]);
    expect((await request(app).get(`/api/v1/tutor/classes/${SEED_CLASS}`).set(bima)).status).toBe(404);
  });

  it('scenario 45: 3 hours refunded as account credit (Rp450,000) are applied to the next invoice; only the remainder is due', async () => {
    const admin = await as(SEEDED.admin);
    const { enrollmentId } = await paid(SEEDED.citra);
    const cn = await request(app)
      .post(`/api/v1/admin/enrollments/${enrollmentId}/refunds`)
      .set(admin)
      .send({ minutes: 180, reason: 'Switching class', asCredit: true });
    expect(cn.body).toMatchObject({ amount: 450000, status: 'paid', paymentRef: 'ACCOUNT_CREDIT' });
    expect(
      (
        await request(app)
          .get('/api/v1/student/credit')
          .set(await as(SEEDED.citra))
      ).body.balance,
    ).toBe(450000);
    const other = await request(app)
      .post('/api/v1/admin/classes')
      .set(admin)
      .send({ name: 'Science Club', tutorId: BIMA, capacity: 3, studentRate: 120000, tutorRate: 80000 });
    const enroll = await request(app)
      .post('/api/v1/student/enrollments')
      .set(await as(SEEDED.citra))
      .send({ classId: other.body.id });
    expect(enroll.body.invoice).toMatchObject({ amount: 1440000, creditApplied: 450000, amountDue: 990000 });
    expect(
      (
        await request(app)
          .get('/api/v1/student/credit')
          .set(await as(SEEDED.citra))
      ).body.balance,
    ).toBe(0);
    // Voiding that invoice returns the credit.
    await request(app)
      .post(`/api/v1/admin/invoices/${enroll.body.invoice.id}/void`)
      .set(admin)
      .send({ reason: 'Changed mind' });
    expect(
      (
        await request(app)
          .get('/api/v1/student/credit')
          .set(await as(SEEDED.citra))
      ).body.balance,
    ).toBe(450000);
  });

  it('scenario 46: an adjustment without a reason is 400; +60 minutes with one shows to the student and is audit-logged; more than one lesson (240 min) is 422', async () => {
    const admin = await as(SEEDED.admin);
    const { enrollmentId } = await paid(SEEDED.citra);
    const bad = await request(app)
      .post(`/api/v1/admin/enrollments/${enrollmentId}/adjustments`)
      .set(admin)
      .send({ minutes: 60 });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_FAILED');
    const ok = await request(app)
      .post(`/api/v1/admin/enrollments/${enrollmentId}/adjustments`)
      .set(admin)
      .send({ minutes: 60, reason: 'Goodwill: tutor late' });
    expect(ok.status).toBe(201);
    const ledger = await request(app)
      .get(`/api/v1/student/classes/${SEED_CLASS}/ledger`)
      .set(await as(SEEDED.citra));
    expect(ledger.body.items[0]).toMatchObject({
      kind: 'adjustment',
      deltaMinutes: 60,
      note: 'Goodwill: tutor late',
    });
    expect(
      (
        await request(app)
          .get(`/api/v1/student/classes/${SEED_CLASS}`)
          .set(await as(SEEDED.citra))
      ).body.balanceMinutes,
    ).toBe(780);
    expect(await db.client.audit_log.count({ where: { action: 'ledger.adjust' } })).toBe(1);
    const tooMuch = await request(app)
      .post(`/api/v1/admin/enrollments/${enrollmentId}/adjustments`)
      .set(admin)
      .send({ minutes: -241, reason: 'Mistake' });
    expect(tooMuch.status).toBe(422);
    expect(tooMuch.body.error.code).toBe('ADJUSTMENT_TOO_LARGE');
  });

  it('scenario 48: a student downloads their own invoice and receipt PDFs; another student’s is 404', async () => {
    const { invoiceId } = await paid(SEEDED.citra);
    for (const kind of ['invoice', 'receipt']) {
      const own = await request(app)
        .get(`/api/v1/documents/${kind}/${invoiceId}.pdf`)
        .set(await as(SEEDED.citra))
        .buffer(true)
        .parse(binary);
      expect(own.status, kind).toBe(200);
      expect((own.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    }
    expect(
      (
        await request(app)
          .get(`/api/v1/documents/invoice/${invoiceId}.pdf`)
          .set(await as(SEEDED.dimas))
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .get(`/api/v1/documents/invoice/${invoiceId}.pdf`)
          .set(await as(SEEDED.admin))
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .get(`/api/v1/documents/invoice/${invoiceId}.pdf`)
          .set(await as(SEEDED.ayu))
      ).status,
    ).toBe(403);
  });

  it.skipIf(!process.env.SUPABASE_ANON_KEY || !process.env.SUPABASE_SERVICE_ROLE_KEY)(
    'scenario 47: a new student must change the one-time password; a deactivated student cannot sign in and keeps their history',
    async () => {
      const admin = await as(SEEDED.admin);
      const email = `new.student.${Date.now()}@sg.test`;
      const created = await request(app)
        .post('/api/v1/admin/users')
        .set(admin)
        .send({ email, fullName: 'New Student', role: 'student' });
      expect(created.status).toBe(201);
      const token = await login(email, created.body.temporaryPassword);
      const me = await request(app)
        .get('/api/v1/me')
        .set({ Authorization: `Bearer ${token}` });
      expect(me.body.mustChangePassword).toBe(true);
      expect(
        (
          await request(app)
            .post('/api/v1/me/password')
            .set({ Authorization: `Bearer ${token}` })
            .send({ password: 'NewPassword2026' })
        ).status,
      ).toBe(200);
      expect(
        (
          await request(app)
            .get('/api/v1/me')
            .set({ Authorization: `Bearer ${token}` })
        ).body.mustChangePassword,
      ).toBe(false);

      await paid(SEEDED.eka);
      const off = await request(app)
        .patch(`/api/v1/admin/users/${SEEDED_IDS[SEEDED.eka]}`)
        .set(admin)
        .send({ isActive: false });
      expect(off.body.isActive).toBe(false);
      // A token issued before deactivation is refused too.
      expect(
        (
          await request(app)
            .get('/api/v1/me')
            .set(await as(SEEDED.eka))
        ).status,
      ).toBe(401);
      const env = testEnv();
      const res = await fetch(`${env.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: env.SUPABASE_ANON_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({ email: SEEDED.eka, password: 'StarGen#2026' }),
      });
      expect(res.ok).toBe(false);
      expect(await db.client.invoices.count({ where: { student_id: SEEDED_IDS[SEEDED.eka] } })).toBe(1);
      await request(app)
        .patch(`/api/v1/admin/users/${SEEDED_IDS[SEEDED.eka]}`)
        .set(admin)
        .send({ isActive: true });
    },
  );
});
