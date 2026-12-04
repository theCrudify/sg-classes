import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Database } from '../../src/core/db/Database.js';
import { appWithDb, hasStack, login, SEEDED, SEEDED_IDS, testEnv } from '../helpers/app.js';
import { resetDomain } from '../helpers/db.js';
import { monthKey } from '../helpers/time.js';

/** Report, earnings, cost and settings tables: searched, sorted and paged by the API. */
describe.skipIf(!hasStack)('server-side lists: reports', () => {
  const db = new Database(testEnv().DATABASE_URL, 4);
  const app = appWithDb(db);
  const as = async (email: string) => ({ Authorization: `Bearer ${await login(email)}` });

  beforeEach(() => resetDomain(db));
  afterAll(async () => {
    await resetDomain(db);
    await db.close();
  });

  it('profitability: search by class name, sort, page; totals and the dashboard stay over every class', async () => {
    const admin = await as(SEEDED.admin);
    for (const name of ['Science Club', 'Science Lab']) {
      const res = await request(app)
        .post('/api/v1/admin/classes')
        .set(admin)
        .send({ name, tutorId: SEEDED_IDS[SEEDED.bima], capacity: 3, studentRate: 120000, tutorRate: 80000 });
      expect(res.status).toBe(201);
    }
    const get = (qs: string) => request(app).get(`/api/v1/admin/reports/profitability?${qs}`).set(admin);

    const found = await get('q=science&sort=className&dir=desc');
    expect(found.status).toBe(200);
    expect(found.body).toMatchObject({ total: 2, page: 1, limit: 10 });
    expect(found.body.items.map((c: { className: string }) => c.className)).toEqual([
      'Science Lab',
      'Science Club',
    ]);
    expect(found.body.totals).toBeDefined();

    // Default order is newest class first.
    const page = await get('limit=1&page=1');
    expect(page.body).toMatchObject({ total: 3, page: 1, limit: 1 });
    expect(page.body.items[0].className).toBe('Science Lab');

    const dash = await request(app).get('/api/v1/admin/dashboard').set(admin);
    expect(dash.status).toBe(200);
    expect(dash.body.totals).toMatchObject({ revenue: 0, prepaid: 0 });
    expect(dash.body.classes).toBeUndefined();

    expect((await get('sort=password')).status).toBe(400);
  });

  it('costs: search by note and category label, filter by month, sort by amount', async () => {
    const admin = await as(SEEDED.admin);
    const add = (amount: number, category: string, note: string, month = monthKey(1)) =>
      request(app).post('/api/v1/admin/costs').set(admin).send({ month, category, amount, note });
    expect((await add(500000, 'room', 'Ruko rent')).status).toBe(201);
    expect((await add(200000, 'marketing', 'Flyers')).status).toBe(201);
    expect((await add(300000, 'marketing', 'Ads', monthKey(2))).status).toBe(201);
    const get = (qs: string) => request(app).get(`/api/v1/admin/costs?${qs}`).set(admin);

    expect((await get('q=ruko')).body.items.map((c: { note: string }) => c.note)).toEqual(['Ruko rent']);
    // The category's Indonesian label is searchable too.
    expect((await get('q=pemasaran')).body.total).toBe(2);

    const month = await get(`month=${monthKey(1)}&sort=amount&dir=asc`);
    expect(month.body).toMatchObject({ total: 2, page: 1, limit: 10 });
    expect(month.body.items.map((c: { amount: number }) => c.amount)).toEqual([200000, 500000]);

    const page2 = await get('sort=amount&dir=desc&limit=2&page=2');
    expect(page2.body).toMatchObject({ total: 3, page: 2 });
    expect(page2.body.items.map((c: { amount: number }) => c.amount)).toEqual([200000]);

    expect((await get('sort=created_at')).status).toBe(400);
  });

  it('tutor earnings, statement lines and settings: paged lists that refuse unknown sorts', async () => {
    const admin = await as(SEEDED.admin);
    const tutors = await request(app)
      .get(`/api/v1/admin/reports/tutor-earnings?month=${monthKey(1)}&sort=amount&dir=desc`)
      .set(admin);
    expect(tutors.status).toBe(200);
    expect(tutors.body).toMatchObject({ month: monthKey(1), total: 0, page: 1, limit: 10, totalAmount: 0 });
    expect((await request(app).get('/api/v1/admin/reports/tutor-earnings?sort=rate').set(admin)).status).toBe(
      400,
    );

    const ayu = await as(SEEDED.ayu);
    const lines = await request(app)
      .get(`/api/v1/tutor/earnings/lines?month=${monthKey(1)}`)
      .set(ayu);
    expect(lines.status).toBe(200);
    expect(lines.body).toMatchObject({ total: 0, page: 1, limit: 10, items: [] });
    expect((await request(app).get('/api/v1/tutor/earnings/lines?sort=rate').set(ayu)).status).toBe(400);
    const statement = await request(app)
      .get(`/api/v1/tutor/earnings?month=${monthKey(1)}`)
      .set(ayu);
    expect(statement.body).toMatchObject({
      monthUpcoming: 0,
      monthTaughtPending: 0,
      awaitingEntryLessons: 0,
    });
    expect(statement.body.lines).toBeUndefined();

    const settings = (qs: string) => request(app).get(`/api/v1/admin/settings?${qs}`).set(admin);
    const lesson = await settings('q=lesson_&sort=key&dir=desc');
    expect(lesson.status).toBe(200);
    expect(lesson.body.items.map((s: { key: string }) => s.key)).toEqual([
      'reminder_lesson_hours',
      'lesson_step_minutes',
      'lesson_min_minutes',
      'lesson_max_minutes',
    ]);
    const all = (await settings('limit=100')).body.total as number;
    const page2 = await settings('limit=5&page=2');
    expect(page2.body).toMatchObject({ total: all, page: 2, limit: 5 });
    expect(page2.body.items).toHaveLength(Math.min(5, all - 5));
    expect((await settings('sort=value')).status).toBe(400);
  });
});
