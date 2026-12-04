import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Database } from '../../src/core/db/Database.js';
import { appWithDb, hasStack, login, SEEDED, SEEDED_IDS, testEnv } from '../helpers/app.js';
import { resetDomain, SEED_CLASS, sql } from '../helpers/db.js';
import { monthKey, monthSlot } from '../helpers/time.js';

describe.skipIf(!hasStack)('overhead, forecast and trends (phase 17)', () => {
  const db = new Database(testEnv().DATABASE_URL, 4);
  const app = appWithDb(db);
  const as = async (email: string) => ({ Authorization: `Bearer ${await login(email)}` });

  beforeEach(() => resetDomain(db));
  afterAll(async () => {
    await resetDomain(db);
    await db.close();
  });

  /** n lessons of `minutes` on days 1..n of last month, 08:00 WIB, for a tutor and class. */
  async function lessons(classId: string, tutorId: string, n: number, minutes: number) {
    await sql(
      db,
      `
      insert into app.lessons (class_id, tutor_id, starts_at, ends_at, month, tutor_rate_snapshot)
      select '${classId}', '${tutorId}', s, s + interval '${minutes} minutes', s, 100000
      from (select (date_trunc('month', now() at time zone 'Asia/Jakarta') - interval '1 month'
                    + (g || ' days')::interval + interval '8 hours') at time zone 'Asia/Jakarta' as s
            from generate_series(0, ${n - 1}) g) x`,
    );
  }

  it('scenario 41: Rp1,000,000 shared overhead over 30 h and 10 h taught → Rp750,000 and Rp250,000', async () => {
    const admin = await as(SEEDED.admin);
    const b = await request(app).post('/api/v1/admin/classes').set(admin).send({
      name: 'Science Club',
      tutorId: SEEDED_IDS[SEEDED.bima],
      capacity: 3,
      studentRate: 120000,
      tutorRate: 80000,
    });
    await lessons(SEED_CLASS, SEEDED_IDS[SEEDED.ayu]!, 20, 90); // 30 h
    await lessons(b.body.id, SEEDED_IDS[SEEDED.bima]!, 10, 60); // 10 h
    const cost = await request(app)
      .post('/api/v1/admin/costs')
      .set(admin)
      .send({ month: monthKey(1), category: 'room', amount: 1000000, note: 'Ruko rent' });
    expect(cost.status).toBe(201);
    const report = await request(app).get('/api/v1/admin/reports/profitability').set(admin);
    const byName = (n: string) => report.body.items.find((i: { className: string }) => i.className === n);
    // The lessons are taught but not approved: their tutor cost is accrued, not ignored.
    expect(byName('Math Olympiad — Group A')).toMatchObject({
      overhead: 750000,
      tutorCostAccrued: 3000000,
      marginAfterOverhead: -3750000,
    });
    expect(byName('Science Club')).toMatchObject({
      overhead: 250000,
      tutorCostAccrued: 1000000,
      marginAfterOverhead: -1250000,
    });
    expect(report.body.totals.overhead).toBe(1000000);
    const listed = await request(app)
      .get(`/api/v1/admin/costs?month=${monthKey(1)}`)
      .set(admin);
    expect(listed.body.items[0]).toMatchObject({ classId: null, amount: 1000000, category: 'room' });
    expect((await request(app).delete(`/api/v1/admin/costs/${cost.body.id}`).set(admin)).status).toBe(204);
  });

  it('scenario 42: trends return trend_months months; forecast tutor cost = scheduled lessons × their snapshot rates', async () => {
    const admin = await as(SEEDED.admin);
    const ayu = await as(SEEDED.ayu);
    for (const day of [3, 10]) {
      expect(
        (
          await request(app)
            .post(`/api/v1/tutor/classes/${SEED_CLASS}/lessons`)
            .set(ayu)
            .send(monthSlot(-1, day))
        ).status,
      ).toBe(201);
    }
    // A lesson keeps the rate it was scheduled with.
    await sql(
      db,
      `update app.lessons set tutor_rate_snapshot = 120000 where id = (select id from app.lessons order by starts_at desc limit 1)`,
    );
    const forecast = await request(app).get('/api/v1/admin/reports/forecast').set(admin);
    expect(forecast.body).toMatchObject({
      month: monthKey(-1),
      tutorCost: 150000 + 180000,
      items: [{ lessons: 2, minutes: 180 }],
    });
    const trends = await request(app).get('/api/v1/admin/reports/trends').set(admin);
    expect(trends.body.months).toHaveLength(6);
    expect(trends.body.months.at(-1).month).toBe(monthKey(0));
    expect(trends.body.byClass[0].months).toHaveLength(6);
  });
});
