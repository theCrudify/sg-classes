import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Database } from '../../src/core/db/Database.js';
import { appWithDb, hasStack, login, SEEDED, testEnv } from '../helpers/app.js';
import { resetDomain, SEED_CLASS, sql } from '../helpers/db.js';
import { monthSlot } from '../helpers/time.js';

describe.skipIf(!hasStack)('notification outbox (phase 15)', () => {
  const db = new Database(testEnv().DATABASE_URL, 4);
  let provider: Server;
  let calls = 0;
  let app: ReturnType<typeof appWithDb>;
  const as = async (email: string) => ({ Authorization: `Bearer ${await login(email)}` });
  const settle = () =>
    request(app).get('/api/v1/internal/settle').set('Authorization', `Bearer ${testEnv().CRON_SECRET}`);

  beforeAll(async () => {
    // A WhatsApp provider that always fails.
    provider = createServer((_req, res) => {
      calls++;
      res.writeHead(500).end('down');
    });
    await new Promise<void>((resolve) => provider.listen(0, resolve));
    const url = `http://127.0.0.1:${(provider.address() as AddressInfo).port}/send`;
    app = appWithDb(db, {
      WHATSAPP_API_URL: url,
      WHATSAPP_API_KEY: 'test-key',
      RESEND_API_KEY: '',
      EMAIL_FROM: '',
    });
  });
  beforeEach(() => resetDomain(db));
  afterAll(async () => {
    provider.close();
    await resetDomain(db);
    await db.close();
  });

  it('scenario 38: in-app row in the same transaction, email skipped as disabled, WhatsApp retried then failed', async () => {
    const enroll = await request(app)
      .post('/api/v1/student/enrollments')
      .set(await as(SEEDED.citra))
      .send({ classId: SEED_CLASS });
    expect(enroll.status).toBe(201);
    const rows = await db.client.notifications.findMany({
      where: { kind: 'invoice_issued' },
      select: { channel: true },
    });
    expect(rows.map((r) => r.channel).sort()).toEqual(['in_app', 'whatsapp']);

    for (let i = 0; i < 6; i++) {
      await sql(
        db,
        `update app.notifications set send_after = now() - interval '1 second' where status = 'pending'`,
      );
      await settle();
    }
    const wa = await db.client.notifications.findFirstOrThrow({
      where: { channel: 'whatsapp', kind: 'invoice_issued' },
    });
    expect(wa).toMatchObject({ status: 'failed', attempts: 5 });
    expect(wa.error).toContain('HTTP 500');
    expect(calls).toBeGreaterThanOrEqual(5);
    const inApp = await db.client.notifications.findFirstOrThrow({ where: { channel: 'in_app' } });
    expect(inApp.status).toBe('sent');
  });

  it('the bell lists in-app notifications and marks them read', async () => {
    await request(app)
      .post('/api/v1/student/enrollments')
      .set(await as(SEEDED.citra))
      .send({ classId: SEED_CLASS });
    const citra = await as(SEEDED.citra);
    const inbox = await request(app).get('/api/v1/me/notifications').set(citra);
    expect(inbox.body).toMatchObject({
      unread: 1,
      items: [
        { kind: 'invoice_issued', payload: { className: 'Math Olympiad — Group A', amount: 'Rp1.800.000' } },
      ],
    });
    await request(app).post(`/api/v1/me/notifications/${inbox.body.items[0].id}/read`).set(citra);
    expect((await request(app).get('/api/v1/me/notifications').set(citra)).body.unread).toBe(0);
    expect(
      (
        await request(app)
          .get('/api/v1/me/notifications')
          .set(await as(SEEDED.dimas))
      ).body.items,
    ).toEqual([]);
  });

  it('review events: changes requested reaches the tutor; approval tells the students, without logbook content', async () => {
    const { body } = await request(app)
      .post('/api/v1/student/enrollments')
      .set(await as(SEEDED.citra))
      .send({ classId: SEED_CLASS });
    await request(app)
      .post(`/api/v1/admin/invoices/${body.invoice.id}/mark-paid`)
      .set(await as(SEEDED.admin))
      .send({ method: 'cash', reference: 'R' });
    const ayu = await as(SEEDED.ayu);
    const lesson = (
      await request(app).post(`/api/v1/tutor/classes/${SEED_CLASS}/lessons`).set(ayu).send(monthSlot(1, 5))
    ).body;
    const view = await request(app)
      .put(`/api/v1/tutor/lessons/${lesson.id}/entry`)
      .set(ayu)
      .send({ topic: 'Secret topic', activities: 'a', observation: 'o', recommendation: 'r' });
    await request(app).post(`/api/v1/tutor/logbooks/${view.body.id}/submit`).set(ayu);
    const admin = await as(SEEDED.admin);
    await request(app)
      .post(`/api/v1/admin/logbooks/${view.body.id}/request-changes`)
      .set(admin)
      .send({ note: 'Add the problems used.' });
    expect((await request(app).get('/api/v1/me/notifications').set(ayu)).body.items[0]).toMatchObject({
      kind: 'changes_requested',
      payload: { note: 'Add the problems used.' },
    });
    await request(app).post(`/api/v1/tutor/logbooks/${view.body.id}/submit`).set(ayu);
    await request(app).post(`/api/v1/admin/logbooks/${view.body.id}/approve`).set(admin);
    const citraInbox = await request(app)
      .get('/api/v1/me/notifications')
      .set(await as(SEEDED.citra));
    const approved = citraInbox.body.items.find((n: { kind: string }) => n.kind === 'logbook_approved');
    expect(approved.payload).toEqual({ className: 'Math Olympiad — Group A', month: lesson.month });
    expect(JSON.stringify(citraInbox.body)).not.toContain('Secret topic');
  });
});
