import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Database } from '../../src/core/db/Database.js';
import { appWithDb, hasStack, login, SEEDED, testEnv } from '../helpers/app.js';
import { resetDomain, SEED_CLASS } from '../helpers/db.js';
import { monthKey, monthSlot } from '../helpers/time.js';

const ENTRY = { topic: 'Primes', activities: 'Sieve', observation: 'Kept pace', recommendation: 'Set A' };

/** Logbook tables and the class roster are searched, sorted and paged by the API. */
describe.skipIf(!hasStack)('server-side lists: logbooks and class roster', () => {
  const db = new Database(testEnv().DATABASE_URL, 4);
  const app = appWithDb(db);
  const as = async (email: string) => ({ Authorization: `Bearer ${await login(email)}` });

  beforeEach(() => resetDomain(db));
  afterAll(async () => {
    await resetDomain(db);
    await db.close();
  });

  /** 3 months ago submitted (view), 2 months ago complete (submit), last month missing an entry (write). */
  async function threeMonths() {
    const ayu = await as(SEEDED.ayu);
    const lesson = async (monthsAgo: number) =>
      (
        await request(app)
          .post(`/api/v1/tutor/classes/${SEED_CLASS}/lessons`)
          .set(ayu)
          .send(monthSlot(monthsAgo, 9))
      ).body.id as string;
    const [l3, l2] = [await lesson(3), await lesson(2)];
    await lesson(1);
    const write = (id: string) => request(app).put(`/api/v1/tutor/lessons/${id}/entry`).set(ayu).send(ENTRY);
    const view = await write(l3);
    expect((await write(l2)).status).toBe(200);
    expect((await request(app).post(`/api/v1/tutor/logbooks/${view.body.id}/submit`).set(ayu)).status).toBe(
      200,
    );
  }

  it('tutor logbooks: one row per class and month, next step, urgent first, searched and paged', async () => {
    await threeMonths();
    const ayu = await as(SEEDED.ayu);
    const get = (qs: string) => request(app).get(`/api/v1/tutor/logbooks?${qs}`).set(ayu);

    const todo = await get('');
    expect(todo.status).toBe(200);
    expect(todo.body).toMatchObject({ total: 3, page: 1, limit: 10 });
    expect(todo.body.items).toMatchObject([
      {
        month: monthKey(1),
        next: 'write',
        missingEnded: 1,
        written: 0,
        lessons: 1,
        canEdit: true,
        canSubmit: false,
      },
      { month: monthKey(2), next: 'submit', status: 'draft', written: 1, canSubmit: true },
      { month: monthKey(3), next: 'view', status: 'submitted', canEdit: false, canSubmit: false },
    ]);

    expect((await get('q=submitted')).body.total).toBe(1);
    expect((await get('q=no-such-class')).body.total).toBe(0);
    const byMonth = await get('sort=month&dir=asc&limit=2&page=2');
    expect(byMonth.body).toMatchObject({ total: 3, page: 2, limit: 2 });
    expect(byMonth.body.items.map((r: { month: string }) => r.month)).toEqual([monthKey(1)]);

    // Another tutor's classes never show.
    expect(
      (
        await request(app)
          .get('/api/v1/tutor/logbooks')
          .set(await as(SEEDED.bima))
      ).body.total,
    ).toBe(0);
    expect((await get('sort=password')).status).toBe(400);
  });

  it('admin logbooks: status filter with search, sort and page', async () => {
    await threeMonths();
    const admin = await as(SEEDED.admin);
    const get = (qs: string) => request(app).get(`/api/v1/admin/logbooks?${qs}`).set(admin);

    // Only months with an entry have a logbook row: 3 months ago (submitted) and 2 months ago (draft).
    const all = await get('q=ayu&sort=month&dir=asc');
    expect(all.status).toBe(200);
    expect(all.body).toMatchObject({ total: 2, page: 1, limit: 10 });
    expect(all.body.items.map((l: { month: string }) => l.month)).toEqual([monthKey(3), monthKey(2)]);

    expect((await get('status=submitted')).body.items).toMatchObject([{ month: monthKey(3) }]);
    expect((await get('status=submitted&q=draft')).body.total).toBe(0);
    const page2 = await get('sort=entries&limit=1&page=2');
    expect(page2.body).toMatchObject({ total: 2, page: 2, limit: 1 });
    expect(page2.body.items).toHaveLength(1);

    expect((await get('sort=password')).status).toBe(400);
    expect((await get('cursor=abc')).status).toBe(400);
  });

  it('admin class roster: search by name or email, sort, page', async () => {
    for (const email of [SEEDED.citra, SEEDED.dimas]) {
      const res = await request(app)
        .post('/api/v1/student/enrollments')
        .set(await as(email))
        .send({ classId: SEED_CLASS });
      expect(res.status).toBe(201);
    }
    const admin = await as(SEEDED.admin);
    const get = (qs: string) =>
      request(app).get(`/api/v1/admin/classes/${SEED_CLASS}/students?${qs}`).set(admin);

    const all = await get('sort=name&dir=desc');
    expect(all.status).toBe(200);
    expect(all.body).toMatchObject({ total: 2, page: 1, limit: 10 });
    expect(all.body.items.map((s: { fullName: string }) => s.fullName)).toEqual([
      'Dimas Saputra',
      'Citra Dewi',
    ]);

    expect((await get('q=dimas')).body.items).toMatchObject([{ fullName: 'Dimas Saputra' }]);
    expect((await get(`q=${encodeURIComponent(SEEDED.citra)}`)).body.total).toBe(1);
    const page2 = await get('limit=1&page=2');
    expect(page2.body).toMatchObject({ total: 2, page: 2, limit: 1 });
    expect(page2.body.items.map((s: { fullName: string }) => s.fullName)).toEqual(['Dimas Saputra']);

    expect((await get('sort=password')).status).toBe(400);
  });
});
