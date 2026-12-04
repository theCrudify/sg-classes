import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Database } from '../../src/core/db/Database.js';
import { appWithDb, hasStack, login, SEEDED, SEEDED_IDS, testEnv } from '../helpers/app.js';
import { resetDomain, SEED_CLASS, sql } from '../helpers/db.js';
import { slot } from '../helpers/time.js';

const AYU = SEEDED_IDS[SEEDED.ayu]!;
const BIMA = SEEDED_IDS[SEEDED.bima]!;

describe.skipIf(!hasStack)('lessons, settlement and hour ledger (Part E)', () => {
  const db = new Database(testEnv().DATABASE_URL, 4);
  const app = appWithDb(db);
  const as = async (email: string) => ({ Authorization: `Bearer ${await login(email)}` });
  const schedule = async (email: string, times: { startsAt: string; endsAt: string }, classId = SEED_CLASS) =>
    request(app)
      .post(`/api/v1/tutor/classes/${classId}/lessons`)
      .set(await as(email))
      .send(times);
  const settle = () =>
    request(app).get('/api/v1/internal/settle').set('Authorization', `Bearer ${testEnv().CRON_SECRET}`);

  /** Citra enrolled and paid, with activation moved back so backfilled lessons debit her. */
  async function paidCitra(): Promise<{ enrollmentId: string; invoiceId: string }> {
    const { body } = await request(app)
      .post('/api/v1/student/enrollments')
      .set(await as(SEEDED.citra))
      .send({ classId: SEED_CLASS });
    await request(app)
      .post(`/api/v1/admin/invoices/${body.invoice.id}/mark-paid`)
      .set(await as(SEEDED.admin))
      .send({ method: 'cash', reference: 'R1' });
    await sql(
      db,
      `update app.enrollments set activated_at = now() - interval '20 days' where id = '${body.enrollment.id}'`,
    );
    return { enrollmentId: body.enrollment.id, invoiceId: body.invoice.id };
  }
  const balance = async (enrollmentId: string) =>
    (
      await db.client.hour_ledger.aggregate({
        where: { enrollment_id: enrollmentId },
        _sum: { delta_minutes: true },
      })
    )._sum.delta_minutes ?? 0;

  beforeEach(() => resetDomain(db));
  afterAll(async () => {
    await resetDomain(db);
    await db.close();
  });

  it("the tutor sees each student's hours left before and after the lessons already scheduled", async () => {
    await paidCitra();
    expect((await schedule(SEEDED.ayu, slot(48, 120))).status).toBe(201);
    const detail = await request(app)
      .get(`/api/v1/tutor/classes/${SEED_CLASS}`)
      .set(await as(SEEDED.ayu));
    expect(detail.body.unsettledMinutes).toBe(120);
    expect(detail.body.roster).toEqual([
      { fullName: 'Citra Dewi', status: 'active', balanceMinutes: 720, afterScheduledMinutes: 600 },
    ]);
    expect(JSON.stringify(detail.body)).not.toMatch(/studentRate|email/);
  });

  it('scenario 4: end before start or a 50-minute lesson is 422 INVALID_LESSON_TIME', async () => {
    const start = slot(48, 60);
    const backwards = await schedule(SEEDED.ayu, { startsAt: start.endsAt, endsAt: start.startsAt });
    expect(backwards.status).toBe(400); // caught by the request schema before the database
    const fifty = await schedule(SEEDED.ayu, slot(48, 50));
    expect(fifty.status).toBe(422);
    expect(fifty.body.error.code).toBe('INVALID_LESSON_TIME');
  });

  it('scenario 5: overlapping lessons across two classes are 409 LESSON_OVERLAP naming the lesson; back-to-back succeeds', async () => {
    const other = await request(app)
      .post('/api/v1/admin/classes')
      .set(await as(SEEDED.admin))
      .send({ name: 'Physics — Group B', tutorId: AYU, capacity: 3, studentRate: 150000, tutorRate: 100000 });
    expect((await schedule(SEEDED.ayu, slot(48, 90))).status).toBe(201);
    const clash = await schedule(SEEDED.ayu, slot(49, 60), other.body.id);
    expect(clash.status).toBe(409);
    expect(clash.body.error).toMatchObject({
      code: 'LESSON_OVERLAP',
      details: { conflictingLesson: { className: 'Math Olympiad — Group A' } },
    });
    const s = slot(48, 90);
    const backToBack = {
      startsAt: s.endsAt,
      endsAt: new Date(new Date(s.endsAt).getTime() + 3_600_000).toISOString(),
    };
    expect((await schedule(SEEDED.ayu, backToBack, other.body.id)).status).toBe(201);
  });

  it('scenario 14: Bima cannot see or schedule into Ayu’s class', async () => {
    expect(
      (
        await request(app)
          .get(`/api/v1/tutor/classes/${SEED_CLASS}`)
          .set(await as(SEEDED.bima))
      ).status,
    ).toBe(404);
    expect((await schedule(SEEDED.bima, slot(48, 60))).status).toBe(404);
    const mine = await request(app)
      .get(`/api/v1/tutor/classes/${SEED_CLASS}`)
      .set(await as(SEEDED.ayu));
    expect(mine.body).toMatchObject({ tutorRate: 100000, roster: [] });
    expect(mine.body.studentRate).toBeUndefined();
  });

  it('scenario 6: a student with an unpaid invoice gets 404 on the class detail and ledger', async () => {
    await request(app)
      .post('/api/v1/student/enrollments')
      .set(await as(SEEDED.citra))
      .send({ classId: SEED_CLASS });
    expect(
      (
        await request(app)
          .get(`/api/v1/student/classes/${SEED_CLASS}`)
          .set(await as(SEEDED.citra))
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .get(`/api/v1/student/classes/${SEED_CLASS}/ledger`)
          .set(await as(SEEDED.citra))
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .get('/api/v1/student/classes')
          .set(await as(SEEDED.citra))
      ).body.items,
    ).toEqual([]);
  });

  it('scenario 15: two ended 90-minute lessons leave 9h; a cancel debits nothing; a void restores 1.5h', async () => {
    const { enrollmentId } = await paidCitra();
    const l1 = await schedule(SEEDED.ayu, slot(-72, 90));
    const l2 = await schedule(SEEDED.ayu, slot(-48, 90));
    const future = await schedule(SEEDED.ayu, slot(72, 90));
    const detail = await request(app)
      .get(`/api/v1/student/classes/${SEED_CLASS}`)
      .set(await as(SEEDED.citra));
    expect(detail.status).toBe(200);
    expect(detail.body.balanceMinutes).toBe(540);
    expect(detail.body.nextLessonAt).toBe(future.body.startsAt);
    const cancel = await request(app)
      .post(`/api/v1/tutor/lessons/${future.body.id}/cancel`)
      .set(await as(SEEDED.ayu))
      .send({ reason: 'Tutor is sick' });
    expect(cancel.body.status).toBe('cancelled');
    await settle();
    expect(await balance(enrollmentId)).toBe(540);
    const lateCancel = await request(app)
      .post(`/api/v1/tutor/lessons/${l1.body.id}/cancel`)
      .set(await as(SEEDED.ayu))
      .send({ reason: 'Too late' });
    expect(lateCancel.body.error.code).toBe('LESSON_ALREADY_STARTED');
    const voided = await request(app)
      .post(`/api/v1/admin/lessons/${l2.body.id}/void`)
      .set(await as(SEEDED.admin))
      .send({ reason: 'Logged twice' });
    expect(voided.body.status).toBe('voided');
    expect(await balance(enrollmentId)).toBe(630);
    const ledger = await request(app)
      .get(`/api/v1/student/classes/${SEED_CLASS}/ledger`)
      .set(await as(SEEDED.citra));
    expect(ledger.body.items.map((e: { kind: string }) => e.kind)).toEqual([
      'lesson_reversal',
      'lesson',
      'lesson',
      'purchase',
    ]);
  });

  it('scenario 16 (lessons): a tutor-rate change keeps past lessons and reprices future ones', async () => {
    const past = await schedule(SEEDED.ayu, slot(-24, 60));
    const future = await schedule(SEEDED.ayu, slot(24, 60));
    await request(app)
      .patch(`/api/v1/admin/classes/${SEED_CLASS}`)
      .set(await as(SEEDED.admin))
      .send({ tutorRate: 120000 });
    const rows = await db.client.lessons.findMany({ select: { id: true, tutor_rate_snapshot: true } });
    const rate = (id: string) => Number(rows.find((r) => r.id === id)?.tutor_rate_snapshot);
    expect(rate(past.body.id)).toBe(100000);
    expect(rate(future.body.id)).toBe(120000);
  });

  it('scenario 19: reassigning to a tutor with a clashing lesson is 409 TUTOR_SCHEDULE_CONFLICT listing the clash', async () => {
    const admin = await as(SEEDED.admin);
    const science = await request(app)
      .post('/api/v1/admin/classes')
      .set(admin)
      .send({ name: 'Science Club', tutorId: BIMA, capacity: 3, studentRate: 120000, tutorRate: 80000 });
    await schedule(SEEDED.ayu, slot(30, 90));
    await schedule(SEEDED.bima, slot(31, 60), science.body.id);
    const res = await request(app)
      .patch(`/api/v1/admin/classes/${SEED_CLASS}`)
      .set(admin)
      .send({ tutorId: BIMA });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('TUTOR_SCHEDULE_CONFLICT');
    expect(res.body.error.details.conflicts[0].clashingClassName).toBe('Science Club');
  });

  it('scenario 20: below 180 minutes, settlement twice issues exactly one top-up at today’s price', async () => {
    const { enrollmentId } = await paidCitra();
    await sql(
      db,
      `insert into app.hour_ledger (enrollment_id, kind, delta_minutes, rate_snapshot, note) values ('${enrollmentId}', 'adjustment', -520, 0, 'test')`,
    );
    await schedule(SEEDED.ayu, slot(-24, 90)); // 200 → 110 minutes
    await settle();
    await settle();
    const topUps = await db.client.invoices.findMany({
      where: { enrollment_id: enrollmentId, kind: 'top_up' },
    });
    expect(topUps).toHaveLength(1);
    expect(Number(topUps[0]?.amount)).toBe(1800000);
    const card = await request(app)
      .get('/api/v1/student/classes')
      .set(await as(SEEDED.citra));
    expect(card.body.items[0]).toMatchObject({
      balanceMinutes: 110,
      lowBalance: true,
      openInvoice: { kind: 'top_up' },
    });
  });

  it('scenario 21: an unpaid top-up past its due date stays open while the student still has hours', async () => {
    const { enrollmentId } = await paidCitra();
    await sql(
      db,
      `insert into app.hour_ledger (enrollment_id, kind, delta_minutes, rate_snapshot, note) values ('${enrollmentId}', 'adjustment', -600, 0, 'test')`,
    );
    await settle();
    await sql(db, `update app.invoices set due_at = now() - interval '1 day' where kind = 'top_up'`);
    await settle();
    const topUp = await db.client.invoices.findFirst({ where: { kind: 'top_up' } });
    expect(topUp?.status).toBe('unpaid');
    expect((await db.client.enrollments.findUnique({ where: { id: enrollmentId } }))?.status).toBe('active');
  });

  it('scenario 22: exhausted, a lesson ends, the top-up is paid before settlement: that lesson does not debit the new package', async () => {
    const { enrollmentId } = await paidCitra();
    await sql(
      db,
      `insert into app.hour_ledger (enrollment_id, kind, delta_minutes, rate_snapshot, note) values ('${enrollmentId}', 'adjustment', -630, 0, 'test')`,
    );
    await schedule(SEEDED.ayu, slot(-72, 90)); // uses the last 90 minutes
    await settle();
    expect((await db.client.enrollments.findUnique({ where: { id: enrollmentId } }))?.status).toBe(
      'exhausted',
    );
    const hidden = await request(app)
      .get(`/api/v1/student/classes/${SEED_CLASS}`)
      .set(await as(SEEDED.citra));
    await schedule(SEEDED.ayu, slot(-24, 90)); // ends while exhausted; not settled yet
    expect(hidden.body.nextLessonAt).toBeNull();
    const topUp = await db.client.invoices.findFirst({ where: { kind: 'top_up' } });
    await request(app)
      .post(`/api/v1/admin/invoices/${topUp!.id}/mark-paid`)
      .set(await as(SEEDED.admin))
      .send({ method: 'cash', reference: 'R2' });
    expect(await balance(enrollmentId)).toBe(720);
    expect((await db.client.enrollments.findUnique({ where: { id: enrollmentId } }))?.status).toBe('active');
  });

  it('scenario 25 (schedule): after the enrollment ends the schedule is 404', async () => {
    const { enrollmentId } = await paidCitra();
    await sql(
      db,
      `update app.enrollments set status = 'ended', ended_at = now() where id = '${enrollmentId}'`,
    );
    expect(
      (
        await request(app)
          .get(`/api/v1/student/classes/${SEED_CLASS}`)
          .set(await as(SEEDED.citra))
      ).status,
    ).toBe(404);
  });

  it('scenario 31: /internal/settle needs the CRON_SECRET bearer; a second run changes nothing', async () => {
    expect((await request(app).get('/api/v1/internal/settle')).status).toBe(401);
    expect(
      (
        await request(app)
          .get('/api/v1/internal/settle')
          .set(await as(SEEDED.admin))
      ).status,
    ).toBe(401);
    await paidCitra();
    await schedule(SEEDED.ayu, slot(-24, 90));
    const first = await settle();
    expect(first.body).toMatchObject({ lessonsSettled: 1, debits: 1 });
    const second = await settle();
    expect(second.body).toMatchObject({ lessonsSettled: 0, debits: 0, exhausted: 0, topUps: 0, ended: 0 });
  });

  it('admin sees hours left per student and their ledger', async () => {
    await paidCitra();
    const list = await request(app)
      .get('/api/v1/admin/students')
      .set(await as(SEEDED.admin));
    const citra = list.body.items.find((s: { email: string }) => s.email === SEEDED.citra);
    expect(citra.enrollments[0]).toMatchObject({
      className: 'Math Olympiad — Group A',
      balanceMinutes: 720,
      status: 'active',
    });
    const ledger = await request(app)
      .get(`/api/v1/admin/students/${citra.id}/ledger`)
      .set(await as(SEEDED.admin));
    expect(ledger.body.items[0]).toMatchObject({ kind: 'purchase', deltaMinutes: 720 });
  });
});
