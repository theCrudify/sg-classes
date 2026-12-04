import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Database } from '../../src/core/db/Database.js';
import { appWithDb, hasStack, login, SEEDED, SEEDED_IDS, testEnv } from '../helpers/app.js';
import { resetDomain, SEED_CLASS } from '../helpers/db.js';

const CITRA = SEEDED_IDS[SEEDED.citra]!;

/** Students, ledgers, accounts and the audit log are searched, sorted and paged by the API. */
describe.skipIf(!hasStack)('server-side lists: people', () => {
  const db = new Database(testEnv().DATABASE_URL, 4);
  const app = appWithDb(db);
  const as = async (email: string) => ({ Authorization: `Bearer ${await login(email)}` });

  beforeEach(() => resetDomain(db));
  afterAll(async () => {
    await resetDomain(db);
    await db.close();
  });

  /** Citra pays for the seed class (a 720-minute purchase), then gets a +60 adjustment. */
  async function citraWithLedger() {
    const admin = await as(SEEDED.admin);
    const { body } = await request(app)
      .post('/api/v1/student/enrollments')
      .set(await as(SEEDED.citra))
      .send({ classId: SEED_CLASS });
    await request(app)
      .post(`/api/v1/admin/invoices/${body.invoice.id}/mark-paid`)
      .set(admin)
      .send({ method: 'cash', reference: 'R1' });
    const adjusted = await request(app)
      .post(`/api/v1/admin/enrollments/${body.enrollment.id}/adjustments`)
      .set(admin)
      .send({ minutes: 60, reason: 'Makeup bonus' });
    expect(adjusted.status).toBe(201);
    return admin;
  }

  it('admin students: search by name or class, sort, page', async () => {
    const admin = await citraWithLedger();
    const get = (qs: string) => request(app).get(`/api/v1/admin/students?${qs}`).set(admin);

    const byName = await get('q=citra');
    expect(byName.status).toBe(200);
    expect(byName.body).toMatchObject({ total: 1, page: 1, limit: 10 });
    expect(byName.body.items[0]).toMatchObject({ id: CITRA, enrollments: [{ balanceMinutes: 780 }] });
    expect((await get('q=olympiad')).body.items.map((s: { id: string }) => s.id)).toEqual([CITRA]);

    const sorted = (await get('sort=name&dir=asc&limit=100')).body.items.map(
      (s: { fullName: string }) => s.fullName,
    );
    expect(sorted).toEqual([...sorted].sort((a, b) => a.localeCompare(b)));
    const page2 = await get('sort=name&limit=1&page=2');
    expect(page2.body).toMatchObject({ total: sorted.length, page: 2, limit: 1 });
    expect(page2.body.items).toHaveLength(1);

    expect((await get('sort=password')).status).toBe(400);
  });

  it('admin student ledger and the student’s own class ledger: search, sort, page', async () => {
    const admin = await citraWithLedger();
    const get = (qs: string) => request(app).get(`/api/v1/admin/students/${CITRA}/ledger?${qs}`).set(admin);

    const byChange = await get('sort=change&dir=asc');
    expect(byChange.status).toBe(200);
    expect(byChange.body).toMatchObject({ total: 2, page: 1, limit: 10 });
    expect(byChange.body.items.map((e: { deltaMinutes: number }) => e.deltaMinutes)).toEqual([60, 720]);
    expect(byChange.body.items[0]).toMatchObject({ className: 'Math Olympiad — Group A' });

    const found = await get('q=bonus');
    expect(found.body.total).toBe(1);
    expect(found.body.items[0]).toMatchObject({ kind: 'adjustment' });
    expect((await get('limit=1&page=2')).body).toMatchObject({ total: 2, items: [{ kind: 'purchase' }] });
    expect((await get('sort=password')).status).toBe(400);

    const citra = await as(SEEDED.citra);
    const mine = await request(app)
      .get(`/api/v1/student/classes/${SEED_CLASS}/ledger?sort=change&dir=desc`)
      .set(citra);
    expect(mine.body).toMatchObject({ total: 2, page: 1 });
    expect(mine.body.items.map((e: { deltaMinutes: number }) => e.deltaMinutes)).toEqual([720, 60]);
    expect(
      (await request(app).get(`/api/v1/student/classes/${SEED_CLASS}/ledger?sort=class`).set(citra)).status,
    ).toBe(400);
  });

  it('admin users: search, role filter, sort, page', async () => {
    const admin = await as(SEEDED.admin);
    const get = (qs: string) => request(app).get(`/api/v1/admin/users?${qs}`).set(admin);

    const found = await get('q=student.citra');
    expect(found.status).toBe(200);
    expect(found.body).toMatchObject({ total: 1, items: [{ id: CITRA }] });
    expect((await get('q=100%25')).body.total).toBe(0);

    const tutors = await get('role=tutor&sort=name&dir=desc');
    const names = tutors.body.items.map((u: { fullName: string; role: string }) => u.fullName);
    expect(tutors.body.items.every((u: { role: string }) => u.role === 'tutor')).toBe(true);
    expect(names).toEqual([...names].sort((a, b) => b.localeCompare(a)));

    const all = (await get('limit=100')).body.total as number;
    expect((await get('limit=2&page=2')).body).toMatchObject({ total: all, page: 2, limit: 2 });
    expect((await get('sort=password')).status).toBe(400);
  });

  it('audit log: search alongside the entity filter, sort, page', async () => {
    const admin = await citraWithLedger();
    const get = (qs: string) => request(app).get(`/api/v1/admin/audit-log?${qs}`).set(admin);

    const found = await get('entity=enrollment&q=makeup');
    expect(found.status).toBe(200);
    expect(found.body).toMatchObject({
      total: 1,
      items: [{ action: 'ledger.adjust', reason: 'Makeup bonus' }],
    });
    expect((await get('entity=nothing&q=makeup')).body.total).toBe(0);

    const all = (await get('sort=createdAt&dir=asc&limit=100')).body;
    const times = all.items.map((a: { createdAt: string }) => a.createdAt);
    expect(times).toEqual([...times].sort());
    expect((await get('sort=action&dir=asc')).status).toBe(200);
    expect((await get('limit=1&page=2')).body).toMatchObject({ total: all.total, page: 2, limit: 1 });
    expect((await get('sort=password')).status).toBe(400);
  });
});
