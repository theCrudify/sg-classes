import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Database } from '../../src/core/db/Database.js';
import { appWithDb, hasStack, login, SEEDED, SEEDED_IDS, testEnv } from '../helpers/app.js';
import { resetDomain } from '../helpers/db.js';

/** Tables are searched, sorted and paged by the API (`?q=&sort=&dir=&page=&limit=`), not the browser. */
describe.skipIf(!hasStack)('server-side lists', () => {
  const db = new Database(testEnv().DATABASE_URL, 4);
  const app = appWithDb(db);
  const as = async (email: string) => ({ Authorization: `Bearer ${await login(email)}` });

  beforeEach(() => resetDomain(db));
  afterAll(async () => {
    await resetDomain(db);
    await db.close();
  });

  async function newClass(name: string, studentRate: number) {
    const res = await request(app)
      .post('/api/v1/admin/classes')
      .set(await as(SEEDED.admin))
      .send({ name, tutorId: SEEDED_IDS[SEEDED.bima], capacity: 3, studentRate, tutorRate: 80000 });
    expect(res.status).toBe(201);
  }

  it('admin classes: search by name, sort by a whitelisted column, page with a total', async () => {
    await newClass('Science Club', 120000);
    await newClass('Science 100%', 200000);
    await newClass('Chess', 90000);
    const admin = await as(SEEDED.admin);
    const get = (qs: string) => request(app).get(`/api/v1/admin/classes?${qs}`).set(admin);

    const found = await get('q=science&sort=studentRate&dir=asc');
    expect(found.status).toBe(200);
    expect(found.body).toMatchObject({ total: 2, page: 1, limit: 10 });
    expect(found.body.items.map((c: { name: string }) => c.name)).toEqual(['Science Club', 'Science 100%']);

    // % in the search is a literal character, not a wildcard.
    expect((await get('q=100%25')).body.total).toBe(1);

    const all = (await get('limit=100')).body.total as number;
    const page2 = await get('sort=name&dir=asc&limit=2&page=2');
    expect(page2.body).toMatchObject({ total: all, page: 2, limit: 2 });
    expect(page2.body.items).toHaveLength(Math.min(2, all - 2));

    expect((await get('sort=password')).status).toBe(400);
    expect((await get('limit=500')).status).toBe(400);
  });
});
