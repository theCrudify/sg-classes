import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Database } from '../../src/core/db/Database.js';
import { appWithDb, hasStack, login, SEEDED, SEEDED_IDS, testEnv } from '../helpers/app.js';
import { resetDomain, SEED_CLASS, sql } from '../helpers/db.js';
import { monthKey, monthSlot, slot } from '../helpers/time.js';

const BIMA = SEEDED_IDS[SEEDED.bima]!;
const ENTRY = {
  topic: 'Primes',
  activities: 'Sieve in pairs',
  observation: 'Group kept pace',
  recommendation: 'Set A, 1–5',
};

describe.skipIf(!hasStack)('logbooks, review, earnings and reports (Part E)', () => {
  const db = new Database(testEnv().DATABASE_URL, 4);
  const app = appWithDb(db);
  const as = async (email: string) => ({ Authorization: `Bearer ${await login(email)}` });
  const backfill = async (times: { startsAt: string; endsAt: string }, email: string = SEEDED.ayu) =>
    (
      await request(app)
        .post(`/api/v1/tutor/classes/${SEED_CLASS}/lessons`)
        .set(await as(email))
        .send(times)
    ).body;
  const write = async (lessonId: string, email: string = SEEDED.ayu, body = ENTRY) =>
    request(app)
      .put(`/api/v1/tutor/lessons/${lessonId}/entry`)
      .set(await as(email))
      .send(body);
  const monthView = async (key: string, email: string = SEEDED.ayu) =>
    request(app)
      .get(`/api/v1/tutor/classes/${SEED_CLASS}/logbooks/${key}`)
      .set(await as(email));
  const submit = async (id: string, email: string = SEEDED.ayu) =>
    request(app)
      .post(`/api/v1/tutor/logbooks/${id}/submit`)
      .set(await as(email));
  const approve = async (id: string) =>
    request(app)
      .post(`/api/v1/admin/logbooks/${id}/approve`)
      .set(await as(SEEDED.admin));

  /** One 90-minute lesson `monthsAgo` with its entry, submitted (and approved unless told not to). */
  async function closedMonth(monthsAgo: number, opts: { approve?: boolean } = {}) {
    const lesson = await backfill(monthSlot(monthsAgo, 9));
    const view = await write(lesson.id);
    expect((await submit(view.body.id)).status).toBe(200);
    if (opts.approve !== false) expect((await approve(view.body.id)).status).toBe(200);
    return { lessonId: lesson.id as string, logbookId: view.body.id as string };
  }

  async function paid(email: string, activatedDaysAgo = 120) {
    const { body } = await request(app)
      .post('/api/v1/student/enrollments')
      .set(await as(email))
      .send({ classId: SEED_CLASS });
    await request(app)
      .post(`/api/v1/admin/invoices/${body.invoice.id}/mark-paid`)
      .set(await as(SEEDED.admin))
      .send({ method: 'cash', reference: 'R' });
    await sql(
      db,
      `update app.enrollments set activated_at = now() - interval '${activatedDaysAgo} days' where id = '${body.enrollment.id}'`,
    );
    return body.enrollment.id as string;
  }

  beforeEach(() => resetDomain(db));
  afterAll(async () => {
    await resetDomain(db);
    await db.close();
  });

  it('scenario 8: no entry before the lesson ends; a second save updates the one entry', async () => {
    const upcoming = await backfill(slot(24, 60));
    const early = await write(upcoming.id);
    expect(early.status).toBe(409);
    expect(early.body.error.code).toBe('LESSON_NOT_ENDED');
    const past = await backfill(monthSlot(1, 3));
    await write(past.id);
    const again = await write(past.id, SEEDED.ayu, { ...ENTRY, topic: 'Primes, revisited' });
    expect(again.status).toBe(200);
    expect(again.body.lessons[0].entry.topic).toBe('Primes, revisited');
    expect(await db.client.logbook_entries.count()).toBe(1);
  });

  it('scenario 9: submitting last month with a lesson missing its entry is 409 LOGBOOK_INCOMPLETE listing it', async () => {
    const first = await backfill(monthSlot(1, 3));
    const second = await backfill(monthSlot(1, 10));
    const view = await write(first.id);
    expect(view.body.submit).toMatchObject({
      allowed: false,
      monthEnded: true,
      missing: [{ lessonId: second.id }],
    });
    const res = await submit(view.body.id);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'LOGBOOK_INCOMPLETE',
      details: { missing: [{ lessonId: second.id }] },
    });
  });

  it('scenario 29: submitting this month before it ends is 409 MONTH_NOT_ENDED; lessons can still be added', async () => {
    const lesson = await backfill(slot(-1, 30));
    const view = await write(lesson.id);
    const res = await submit(view.body.id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('MONTH_NOT_ENDED');
    expect((await backfill(slot(48, 60))).id).toBeDefined();
  });

  it('scenarios 10 and 11: preview = approved total = Rp150,000; approving again adds nothing, even by SQL', async () => {
    const { logbookId } = await closedMonth(1, { approve: false });
    const preview = await request(app)
      .get(`/api/v1/admin/logbooks/${logbookId}/earnings-preview`)
      .set(await as(SEEDED.admin));
    expect(preview.body).toMatchObject({
      total: 150000,
      lines: [{ minutes: 90, rate: 100000, amount: 150000, tutorName: 'Ayu Lestari' }],
    });
    const approved = await approve(logbookId);
    expect(approved.body.earnings.total).toBe(150000);
    const again = await approve(logbookId);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('ALREADY_APPROVED');
    const lesson = await db.client.tutor_earnings.findFirstOrThrow();
    await expect(
      sql(
        db,
        `insert into app.tutor_earnings (lesson_id, logbook_id, tutor_id, class_id, minutes, rate, amount)
               values ('${lesson.lesson_id}', '${logbookId}', '${lesson.tutor_id}', '${SEED_CLASS}', 90, 100000, 150000)`,
      ),
    ).rejects.toThrow();
    expect(await db.client.tutor_earnings.count()).toBe(1);
    const statement = await request(app)
      .get(`/api/v1/tutor/earnings?month=${monthKey(1)}`)
      .set(await as(SEEDED.ayu));
    expect(statement.body).toMatchObject({ monthApproved: 150000, allTimeApproved: 150000 });
    const lines = await request(app)
      .get(`/api/v1/tutor/earnings/lines?month=${monthKey(1)}`)
      .set(await as(SEEDED.ayu));
    expect(lines.body).toMatchObject({ total: 1, items: [{ status: 'approved', amount: 150000 }] });
  });

  it('scenario 12: editing an entry of an approved logbook is refused through the API and by SQL', async () => {
    const { lessonId } = await closedMonth(1);
    const res = await write(lessonId, SEEDED.ayu, { ...ENTRY, topic: 'Changed' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LOGBOOK_LOCKED');
    await expect(
      sql(db, `update app.logbook_entries set topic = 'Changed' where lesson_id = '${lessonId}'`),
    ).rejects.toThrow();
  });

  it('D4: request changes needs a note, keeps the tutor’s text, and the tutor resubmits', async () => {
    const { logbookId, lessonId } = await closedMonth(1, { approve: false });
    const admin = await as(SEEDED.admin);
    expect(
      (await request(app).post(`/api/v1/admin/logbooks/${logbookId}/request-changes`).set(admin).send({}))
        .status,
    ).toBe(400);
    const sent = await request(app)
      .post(`/api/v1/admin/logbooks/${logbookId}/request-changes`)
      .set(admin)
      .send({
        note: 'Please describe the activities in more detail.',
        entryNotes: { [lessonId]: 'Which problems?' },
      });
    expect(sent.body.status).toBe('changes_requested');
    const view = await monthView(monthKey(1));
    expect(view.body.reviews[0]).toMatchObject({
      action: 'request_changes',
      entryNotes: { [lessonId]: 'Which problems?' },
    });
    expect(view.body.canEdit).toBe(true);
    await write(lessonId, SEEDED.ayu, { ...ENTRY, activities: 'Sieve in pairs, then problems 1–3 of set A' });
    expect((await submit(logbookId)).body.status).toBe('submitted');
    expect((await approve(logbookId)).status).toBe(200);
  });

  it('scenario 7: students see only approved logbooks of paid classes; the Data API gives nothing', async () => {
    await paid(SEEDED.citra);
    await closedMonth(3); // approved
    await closedMonth(2, { approve: false }); // submitted
    const draft = await backfill(monthSlot(1, 9));
    await write(draft.id); // draft
    const citra = await as(SEEDED.citra);
    const list = await request(app).get(`/api/v1/student/classes/${SEED_CLASS}/logbooks`).set(citra);
    expect(list.body.items.map((l: { month: string }) => l.month)).toEqual([monthKey(3)]);
    const all = await db.client.logbooks.findMany({ select: { id: true, status: true } });
    for (const lb of all.filter((l) => l.status !== 'approved')) {
      expect((await request(app).get(`/api/v1/student/logbooks/${lb.id}`).set(citra)).status).toBe(404);
    }
    const ok = all.find((l) => l.status === 'approved')!;
    const detail = await request(app).get(`/api/v1/student/logbooks/${ok.id}`).set(citra);
    expect(detail.body.entries[0]).toMatchObject({ topic: 'Primes' });
    expect(
      (
        await request(app)
          .get(`/api/v1/student/logbooks/${ok.id}`)
          .set(await as(SEEDED.dimas))
      ).status,
    ).toBe(404);

    const env = testEnv();
    if (env.SUPABASE_ANON_KEY) {
      for (const profile of ['public', 'app']) {
        const res = await fetch(`${env.SUPABASE_URL}/rest/v1/logbooks?select=*`, {
          headers: {
            apikey: env.SUPABASE_ANON_KEY,
            Authorization: `Bearer ${await login(SEEDED.citra)}`,
            'Accept-Profile': profile,
          },
        });
        const body = (await res.json()) as unknown;
        expect(res.ok && Array.isArray(body) && body.length > 0).toBe(false);
      }
    }
  });

  it('scenario 24: after reassignment the previous tutor loses the class but keeps their own lesson and entry until approval', async () => {
    const lesson = await backfill(monthSlot(1, 5));
    expect(
      (
        await request(app)
          .patch(`/api/v1/admin/classes/${SEED_CLASS}`)
          .set(await as(SEEDED.admin))
          .send({ tutorId: BIMA })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .get(`/api/v1/tutor/classes/${SEED_CLASS}`)
          .set(await as(SEEDED.ayu))
      ).status,
    ).toBe(404);
    const entry = await write(lesson.id);
    expect(entry.status).toBe(200);
    expect(entry.body.isClassTutor).toBe(false);
    expect(entry.body.lessons).toHaveLength(1);
    expect((await submit(entry.body.id, SEEDED.ayu)).status).toBe(404); // only the class's tutor submits
    expect((await submit(entry.body.id, SEEDED.bima)).status).toBe(200);
    expect((await approve(entry.body.id)).body.earnings.lines[0].tutorName).toBe('Ayu Lestari'); // earned by who taught
  });

  it('scenario 25 (logbooks): after the enrollment ends, only months with an active package', async () => {
    const enrollmentId = await paid(SEEDED.citra, 0);
    await closedMonth(2);
    await closedMonth(1);
    const lastMonthStart = new Date(monthSlot(1, 0).startsAt);
    lastMonthStart.setUTCHours(lastMonthStart.getUTCHours() - 14); // the first instant of last month in WIB
    await sql(
      db,
      `update app.enrollments set status = 'ended', activated_at = '${lastMonthStart.toISOString()}', ended_at = now() where id = '${enrollmentId}'`,
    );
    const list = await request(app)
      .get(`/api/v1/student/classes/${SEED_CLASS}/logbooks`)
      .set(await as(SEEDED.citra));
    expect(list.body.items.map((l: { month: string }) => l.month)).toEqual([monthKey(1)]);
  });

  it('scenario 30: margin = Rp3,600,000 − Rp150,000 = Rp3,450,000; earned margin shown separately', async () => {
    await paid(SEEDED.citra);
    await paid(SEEDED.dimas);
    await closedMonth(1);
    const report = await request(app)
      .get('/api/v1/admin/reports/profitability')
      .set(await as(SEEDED.admin));
    expect(report.body.items[0]).toMatchObject({
      revenue: 3600000,
      tutorCost: 150000,
      margin: 3450000,
      consumedHours: 3,
      consumedValue: 450000,
      earnedMargin: 300000,
    });
    const dash = await request(app)
      .get('/api/v1/admin/dashboard')
      .set(await as(SEEDED.admin));
    expect(dash.body).toMatchObject({ unpaidInvoices: { count: 0 }, logbooksAwaitingReview: 0 });
    expect(dash.body.totals).toMatchObject({ revenue: 3600000, earnedMargin: 300000, prepaid: 3150000 });
    const byTutor = await request(app)
      .get(`/api/v1/admin/reports/tutor-earnings?month=${monthKey(1)}`)
      .set(await as(SEEDED.admin));
    expect(byTutor.body).toMatchObject({
      total: 1,
      totalAmount: 150000,
      items: [{ tutorName: 'Ayu Lestari', lessons: 1, minutes: 90 }],
    });
  });

  it('scenario 13: tutor and student responses never carry forbidden money fields', async () => {
    await paid(SEEDED.citra);
    const { logbookId } = await closedMonth(1);
    const scan = (value: unknown, forbidden: string[], path = '$'): string[] => {
      if (Array.isArray(value)) return value.flatMap((v, i) => scan(v, forbidden, `${path}[${i}]`));
      if (value && typeof value === 'object') {
        return Object.entries(value).flatMap(([k, v]) => [
          ...(forbidden.includes(k) ? [`${path}.${k}`] : []),
          ...scan(v, forbidden, `${path}.${k}`),
        ]);
      }
      return [];
    };
    const tutorForbidden = [
      'studentRate',
      'revenue',
      'margin',
      'earnedMargin',
      'packagePrice',
      'invoice',
      'openInvoice',
    ];
    const tutor = await as(SEEDED.ayu);
    for (const url of [
      '/tutor/classes',
      `/tutor/classes/${SEED_CLASS}`,
      '/tutor/lessons',
      `/tutor/classes/${SEED_CLASS}/logbooks/${monthKey(1)}`,
      `/tutor/earnings?month=${monthKey(1)}`,
      `/tutor/earnings/lines?month=${monthKey(1)}`,
    ]) {
      const res = await request(app).get(`/api/v1${url}`).set(tutor);
      expect(res.status, url).toBe(200);
      expect(scan(res.body, tutorForbidden), url).toEqual([]);
    }
    const studentForbidden = ['tutorRate', 'tutorCost', 'earned', 'earnings', 'revenue', 'margin'];
    const student = await as(SEEDED.citra);
    for (const url of [
      '/student/catalog',
      '/student/classes',
      `/student/classes/${SEED_CLASS}`,
      `/student/classes/${SEED_CLASS}/ledger`,
      `/student/classes/${SEED_CLASS}/logbooks`,
      `/student/logbooks/${logbookId}`,
      '/student/invoices',
    ]) {
      const res = await request(app).get(`/api/v1${url}`).set(student);
      expect(res.status, url).toBe(200);
      expect(scan(res.body, studentForbidden), url).toEqual([]);
    }
  });
});

describe.skipIf(!hasStack)('scenario 32: list endpoints run a fixed number of queries', () => {
  let queries = 0;
  const db = new Database(testEnv().DATABASE_URL, 2, () => queries++);
  const app = appWithDb(db);
  afterAll(async () => {
    await resetDomain(db);
    await db.close();
  });

  async function count(url: string, email: string) {
    const auth = { Authorization: `Bearer ${await login(email)}` };
    await request(app).get(url).set(auth); // warm caches (settings, profile)
    queries = 0;
    const res = await request(app).get(url).set(auth);
    expect(res.status, url).toBe(200);
    return queries;
  }

  it('the same query count with 1 row and with 50 rows', async () => {
    const urls: [string, string][] = [
      ['/api/v1/admin/classes', SEEDED.admin],
      ['/api/v1/admin/invoices', SEEDED.admin],
      ['/api/v1/admin/students', SEEDED.admin],
      ['/api/v1/admin/lessons', SEEDED.admin],
      ['/api/v1/admin/logbooks', SEEDED.admin],
      ['/api/v1/admin/audit-log', SEEDED.admin],
      ['/api/v1/student/catalog', SEEDED.citra],
      ['/api/v1/student/invoices', SEEDED.citra],
      ['/api/v1/tutor/lessons', SEEDED.ayu],
      ['/api/v1/tutor/classes', SEEDED.ayu],
    ];
    const seedRows = async (n: number) => {
      await resetDomain(db);
      await sql(
        db,
        `
        with c as (
          insert into app.classes (id, name, tutor_id, capacity, package_hours)
          select gen_random_uuid(), 'Class ' || g, '${SEEDED_IDS[SEEDED.ayu]}', 5, 12 from generate_series(2, ${n}) g returning id
        ) insert into app.class_rates (class_id, student_rate, tutor_rate) select id, 150000, 100000 from c`,
      );
      await sql(
        db,
        `
        with e as (
          insert into app.enrollments (class_id, student_id, seat_held_until)
          select id, '${SEEDED_IDS[SEEDED.citra]}', now() + interval '1 day' from app.classes returning id, class_id
        ) insert into app.invoices (enrollment_id, student_id, class_id, kind, hours, rate_snapshot, amount, due_at)
          select id, '${SEEDED_IDS[SEEDED.citra]}', class_id, 'initial', 12, 150000, 1800000, now() + interval '1 day' from e`,
      );
      await sql(
        db,
        `
        insert into app.lessons (class_id, tutor_id, starts_at, ends_at, month, tutor_rate_snapshot)
        select id, '${SEEDED_IDS[SEEDED.ayu]}', now() + (row_number() over () || ' days')::interval,
               now() + (row_number() over () || ' days')::interval + interval '1 hour', now(), 100000
        from app.classes`,
      );
      await sql(
        db,
        `
        insert into app.logbooks (class_id, month) select id, date_trunc('month', now() at time zone 'Asia/Jakarta')::date from app.classes`,
      );
      await sql(
        db,
        `insert into app.audit_log (action, entity) select 'test', 'test' from generate_series(1, ${n})`,
      );
    };
    await seedRows(1);
    const one: [string, number][] = [];
    for (const [u, e] of urls) one.push([u, await count(u, e)]);
    await seedRows(50);
    for (const [url, email] of urls) {
      const q = await count(url, email);
      expect(q, url).toBe(one.find(([u]) => u === url)![1]);
    }
  });
});
