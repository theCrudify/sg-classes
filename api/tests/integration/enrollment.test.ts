import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Database } from '../../src/core/db/Database.js';
import { appWithDb, hasStack, login, SEEDED, testEnv } from '../helpers/app.js';
import { resetDomain, SEED_CLASS, sql } from '../helpers/db.js';

describe.skipIf(!hasStack)('enrollment and invoicing (Part E)', () => {
  const db = new Database(testEnv().DATABASE_URL, 4);
  const app = appWithDb(db);
  const as = async (email: string) => ({ Authorization: `Bearer ${await login(email)}` });
  const enroll = async (email: string, classId = SEED_CLASS) =>
    request(app)
      .post('/api/v1/student/enrollments')
      .set(await as(email))
      .send({ classId });
  const markPaid = async (invoiceId: string) =>
    request(app)
      .post(`/api/v1/admin/invoices/${invoiceId}/mark-paid`)
      .set(await as(SEEDED.admin))
      .send({ method: 'bank_transfer', reference: 'TRF-1' });

  beforeEach(() => resetDomain(db));
  afterAll(async () => {
    await resetDomain(db);
    await db.close();
  });

  it('enroll issues an initial invoice for package hours x student rate, held 48 hours', async () => {
    const res = await enroll(SEEDED.citra);
    expect(res.status).toBe(201);
    expect(res.body.enrollment.status).toBe('pending');
    expect(res.body.invoice).toMatchObject({
      kind: 'initial',
      hours: 12,
      rate: 150000,
      amount: 1800000,
      status: 'unpaid',
    });
    expect(res.body.invoice.number).toMatch(/^INV-\d{4}-\d{5}$/);
    const held = new Date(res.body.enrollment.seatHeldUntil).getTime() - Date.now();
    expect(held).toBeGreaterThan(47.9 * 3_600_000);
  });

  it('scenario 1: enrolling twice in the same class is 409 DUPLICATE_ENROLLMENT', async () => {
    await enroll(SEEDED.citra);
    const res = await enroll(SEEDED.citra);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_ENROLLMENT');
  });

  it('scenario 2: three students one after another; the third gets CAPACITY_FULL', async () => {
    expect((await enroll(SEEDED.citra)).status).toBe(201);
    expect((await enroll(SEEDED.dimas)).status).toBe(201);
    const third = await enroll(SEEDED.eka);
    expect(third.status).toBe(409);
    expect(third.body.error.code).toBe('CAPACITY_FULL');
  });

  it('scenario 2: three students concurrently; exactly two succeed', async () => {
    const results = await Promise.all([enroll(SEEDED.citra), enroll(SEEDED.dimas), enroll(SEEDED.eka)]);
    expect(results.filter((r) => r.status === 201)).toHaveLength(2);
    const refused = results.filter((r) => r.status !== 201);
    expect(refused).toHaveLength(1);
    expect(refused[0]?.body.error.code).toBe('CAPACITY_FULL');
  });

  it('scenario 3: an unpaid initial invoice past due is voided, the enrollment ends and the seat frees', async () => {
    const citra = await enroll(SEEDED.citra);
    await enroll(SEEDED.dimas);
    await sql(
      db,
      `update app.invoices set due_at = now() - interval '1 minute' where id = '${citra.body.invoice.id}'`,
    );
    await sql(
      db,
      `update app.enrollments set seat_held_until = now() - interval '1 minute' where id = '${citra.body.enrollment.id}'`,
    );
    expect((await enroll(SEEDED.eka)).status).toBe(201);
    const list = await request(app)
      .get('/api/v1/student/invoices')
      .set(await as(SEEDED.citra));
    expect(list.body.items[0].status).toBe('void');
    const status = await db.client.enrollments.findUnique({
      where: { id: citra.body.enrollment.id },
      select: { status: true },
    });
    expect(status?.status).toBe('ended');
  });

  it('mark paid credits 12 hours, activates the enrollment and is audit-logged; paying twice is refused', async () => {
    const { body } = await enroll(SEEDED.citra);
    const paid = await markPaid(body.invoice.id);
    expect(paid.status).toBe(200);
    expect(paid.body).toMatchObject({ status: 'paid', paymentMethod: 'bank_transfer', paymentRef: 'TRF-1' });
    const enrollment = await db.client.enrollments.findUnique({ where: { id: body.enrollment.id } });
    expect(enrollment).toMatchObject({ status: 'active', seat_held_until: null });
    expect(enrollment?.activated_at).not.toBeNull();
    const balance = await db.client.hour_ledger.aggregate({
      where: { enrollment_id: body.enrollment.id },
      _sum: { delta_minutes: true },
    });
    expect(balance._sum.delta_minutes).toBe(720);
    expect(await db.client.audit_log.count({ where: { action: 'invoice.mark_paid' } })).toBe(1);
    const again = await markPaid(body.invoice.id);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('INVOICE_NOT_UNPAID');
  });

  it('a student claim puts the invoice in the admin queue without changing its status', async () => {
    const { body } = await enroll(SEEDED.citra);
    const claim = await request(app)
      .post(`/api/v1/student/invoices/${body.invoice.id}/claim`)
      .set(await as(SEEDED.citra))
      .send({ reference: 'BCA 123' });
    expect(claim.body).toMatchObject({ status: 'unpaid', claimRef: 'BCA 123' });
    const queue = await request(app)
      .get('/api/v1/admin/invoices?claimed=true&status=unpaid')
      .set(await as(SEEDED.admin));
    expect(queue.body.items.map((i: { id: string }) => i.id)).toEqual([body.invoice.id]);
    const other = await request(app)
      .post(`/api/v1/student/invoices/${body.invoice.id}/claim`)
      .set(await as(SEEDED.dimas))
      .send({ reference: 'BCA 123' });
    expect(other.status).toBe(404);
  });

  it('scenario 23: reverting the only paid initial invoice before any lesson returns the enrollment to pending with a 48h hold', async () => {
    const { body } = await enroll(SEEDED.citra);
    await markPaid(body.invoice.id);
    const revert = await request(app)
      .post(`/api/v1/admin/invoices/${body.invoice.id}/revert-payment`)
      .set(await as(SEEDED.admin))
      .send({ reason: 'Transfer bounced' });
    expect(revert.status).toBe(200);
    expect(revert.body.status).toBe('unpaid');
    const enrollment = await db.client.enrollments.findUnique({ where: { id: body.enrollment.id } });
    expect(enrollment?.status).toBe('pending');
    expect(enrollment!.seat_held_until!.getTime() - Date.now()).toBeGreaterThan(47.9 * 3_600_000);
    await enroll(SEEDED.dimas);
    expect((await enroll(SEEDED.eka)).body.error.code).toBe('CAPACITY_FULL'); // seat still counted
    expect((await markPaid(body.invoice.id)).status).toBe(200); // can be paid again (second posting)
  });

  it('scenario 17: reverting after hours were used is 409 PAYMENT_ALREADY_CONSUMED', async () => {
    const { body } = await enroll(SEEDED.citra);
    await markPaid(body.invoice.id);
    await sql(
      db,
      `insert into app.hour_ledger (enrollment_id, kind, delta_minutes, rate_snapshot) values ('${body.enrollment.id}', 'adjustment', -90, 0)`,
    );
    const res = await request(app)
      .post(`/api/v1/admin/invoices/${body.invoice.id}/revert-payment`)
      .set(await as(SEEDED.admin))
      .send({ reason: 'Customer changed mind' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PAYMENT_ALREADY_CONSUMED');
  });

  it('voiding an unpaid initial invoice ends the enrollment and frees the seat', async () => {
    const { body } = await enroll(SEEDED.citra);
    await enroll(SEEDED.dimas);
    const res = await request(app)
      .post(`/api/v1/admin/invoices/${body.invoice.id}/void`)
      .set(await as(SEEDED.admin))
      .send({ reason: 'Duplicate request' });
    expect(res.body).toMatchObject({ status: 'void', voidReason: 'Duplicate request' });
    expect((await enroll(SEEDED.eka)).status).toBe(201);
  });

  it('scenario 18: lowering capacity below current seats is 409 CAPACITY_BELOW_ENROLLED', async () => {
    await enroll(SEEDED.citra);
    await enroll(SEEDED.dimas);
    const res = await request(app)
      .patch(`/api/v1/admin/classes/${SEED_CLASS}`)
      .set(await as(SEEDED.admin))
      .send({ capacity: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CAPACITY_BELOW_ENROLLED');
  });

  it('scenario 16 (invoices): a student-rate change keeps issued invoices and prices new ones', async () => {
    const first = await enroll(SEEDED.citra);
    const admin = await as(SEEDED.admin);
    const preview = await request(app)
      .post(`/api/v1/admin/classes/${SEED_CLASS}/preview-change`)
      .set(admin)
      .send({ studentRate: 175000 });
    expect(preview.body).toMatchObject({
      issuedInvoicesUnchanged: 1,
      blockers: [],
      changes: { studentRate: { from: 150000, to: 175000 } },
    });
    expect(
      (
        await request(app)
          .patch(`/api/v1/admin/classes/${SEED_CLASS}`)
          .set(admin)
          .send({ studentRate: 175000 })
      ).status,
    ).toBe(200);
    const mine = await request(app)
      .get('/api/v1/student/invoices')
      .set(await as(SEEDED.citra));
    expect(mine.body.items[0]).toMatchObject({ id: first.body.invoice.id, amount: 1800000 });
    expect((await enroll(SEEDED.dimas)).body.invoice.amount).toBe(12 * 175000);
    expect(await db.client.audit_log.count({ where: { action: 'class.update' } })).toBe(1);
  });

  it('scenario 26: archiving a class with a live enrollment is 409 CLASS_NOT_ARCHIVABLE; an empty class archives and leaves the catalog', async () => {
    await enroll(SEEDED.citra);
    const admin = await as(SEEDED.admin);
    const refused = await request(app)
      .patch(`/api/v1/admin/classes/${SEED_CLASS}`)
      .set(admin)
      .send({ status: 'archived' });
    expect(refused.body.error.code).toBe('CLASS_NOT_ARCHIVABLE');
    const created = await request(app).post('/api/v1/admin/classes').set(admin).send({
      name: 'Chess Club',
      tutorId: '00000000-0000-4000-8000-0000000000b2',
      capacity: 4,
      studentRate: 80000,
      tutorRate: 120000,
    });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ packageHours: 12, breakEvenSeats: 2 });
    expect(
      (
        await request(app)
          .patch(`/api/v1/admin/classes/${created.body.id}`)
          .set(admin)
          .send({ status: 'archived' })
      ).status,
    ).toBe(200);
    const catalog = await request(app)
      .get('/api/v1/student/catalog')
      .set(await as(SEEDED.eka));
    expect(catalog.body.items.map((c: { name: string }) => c.name)).toEqual(['Math Olympiad — Group A']);
    expect(catalog.body.items[0]).toEqual({
      id: SEED_CLASS,
      name: 'Math Olympiad — Group A',
      description: expect.any(String),
      tutorName: 'Ayu Lestari',
      packageHours: 12,
      packagePrice: 1800000,
      seatsLeft: 1,
      packages: [{ id: expect.any(String), hours: 12, isActive: true, price: 1800000 }],
    });
  });

  it('the break-even guard needs confirmation for a class that loses money when full', async () => {
    const admin = await as(SEEDED.admin);
    const body = {
      name: 'Loss maker',
      tutorId: '00000000-0000-4000-8000-0000000000b1',
      capacity: 2,
      studentRate: 40000,
      tutorRate: 100000,
    };
    const refused = await request(app).post('/api/v1/admin/classes').set(admin).send(body);
    expect(refused.status).toBe(400);
    expect(refused.body.error.details.fieldErrors['body.confirmUnprofitable']).toBeDefined();
    expect(
      (
        await request(app)
          .post('/api/v1/admin/classes')
          .set(admin)
          .send({ ...body, confirmUnprofitable: true })
      ).status,
    ).toBe(201);
  });

  it('scenario 33: settings change within range is audit-logged; out of range is 400', async () => {
    const admin = await as(SEEDED.admin);
    const ok = await request(app)
      .patch('/api/v1/admin/settings')
      .set(admin)
      .send({ key: 'low_balance_minutes', value: 120 });
    expect(ok.body).toMatchObject({ key: 'low_balance_minutes', value: 120, updatedByName: 'Nadia Admin' });
    expect(await db.client.audit_log.count({ where: { action: 'setting.update' } })).toBe(1);
    const bad = await request(app)
      .patch('/api/v1/admin/settings')
      .set(admin)
      .send({ key: 'low_balance_minutes', value: 100000 });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('scenario 34 (API): a status code outside its reference table is refused', async () => {
    const res = await request(app)
      .get('/api/v1/admin/invoices?status=refunded')
      .set(await as(SEEDED.admin));
    expect(res.status).toBe(400);
  });

  it('role prefixes are guarded: students cannot reach /admin, tutors cannot enroll', async () => {
    expect(
      (
        await request(app)
          .get('/api/v1/admin/classes')
          .set(await as(SEEDED.citra))
      ).status,
    ).toBe(403);
    expect((await enroll(SEEDED.bima)).status).toBe(403);
  });

  it('the admin sees who is on a class with status and hours left; a tutor cannot', async () => {
    const paid = await enroll(SEEDED.citra);
    await markPaid(paid.body.invoice.id);
    await enroll(SEEDED.dimas);
    const res = await request(app)
      .get(`/api/v1/admin/classes/${SEED_CLASS}/students`)
      .set(await as(SEEDED.admin));
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([
      expect.objectContaining({ fullName: 'Citra Dewi', status: 'active', balanceMinutes: 720 }),
      expect.objectContaining({ fullName: 'Dimas Saputra', status: 'pending', balanceMinutes: 0 }),
    ]);
    expect(
      (
        await request(app)
          .get(`/api/v1/admin/classes/${SEED_CLASS}/students`)
          .set(await as(SEEDED.ayu))
      ).status,
    ).toBe(403);
  });
});
