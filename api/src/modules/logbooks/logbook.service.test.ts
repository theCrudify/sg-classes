import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { FixedClock } from '../../lib/clock.js';
import { ADMIN, FakeAudit } from '../../../tests/fakes/settings.js';
import type { EarningsService } from '../earnings/earnings.service.js';
import type { ILogbookRepository, LogbookRow, MissingLesson } from './logbook.repository.js';
import { LogbookService } from './logbook.service.js';

const AYU: AuthUser = { id: 'ayu', email: 'a', fullName: 'Ayu', role: 'tutor', preferredLocale: null };
const nov = new Date(Date.UTC(2026, 10, 1));

function setup(status: LogbookRow['status'], missing: MissingLesson[] = [], now = '2026-12-03T00:00:00Z') {
  let row = {
    id: 'b1',
    class_id: 'math',
    class_name: 'Math',
    class_tutor_id: 'ayu',
    tutor_name: 'Ayu',
    month: nov,
    status,
    tutor_can_edit: true,
    submitted_at: null,
    approved_at: null,
    created_at: nov,
    entry_count: 1,
    lesson_count: 1,
  } as LogbookRow;
  const posted: string[] = [];
  const logbooks = {
    lock: async () => row,
    find: async () => row,
    missing: async () => missing,
    setStatus: async (_id: string, d: { status: LogbookRow['status'] }) =>
      void (row = { ...row, status: d.status }),
    addReview: async () => undefined,
  } as unknown as ILogbookRepository;
  const earnings = {
    post: async (_r: unknown, id: string) => (posted.push(id), { lines: [], total: 150000 }),
  } as unknown as EarningsService;
  const service = new LogbookService(
    new FakeUnitOfWork({ logbooks, audit: new FakeAudit() } as never),
    earnings,
    new FixedClock(new Date(now)),
  );
  return { service, posted, row: () => row };
}

describe('LogbookService', () => {
  it('submits a complete, ended month', async () => {
    const t = setup('draft');
    expect((await t.service.submit(AYU, 'b1')).status).toBe('submitted');
  });

  it('refuses before the month ends in WIB, and while entries are missing', async () => {
    await expect(setup('draft', [], '2026-11-30T16:59:00Z').service.submit(AYU, 'b1')).rejects.toMatchObject({
      code: 'MONTH_NOT_ENDED',
    });
    const missing = [{ id: 'l2', starts_at: nov, ends_at: nov, ended: true }];
    await expect(setup('draft', missing).service.submit(AYU, 'b1')).rejects.toMatchObject({
      code: 'LOGBOOK_INCOMPLETE',
      details: { missing: [{ lessonId: 'l2' }] },
    });
  });

  it('only the class tutor submits', async () => {
    await expect(setup('draft').service.submit({ ...AYU, id: 'bima' }, 'b1')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('approves once and posts earnings; a second approval is ALREADY_APPROVED', async () => {
    const t = setup('submitted');
    expect((await t.service.approve(ADMIN, 'b1')).earnings.total).toBe(150000);
    expect(t.posted).toEqual(['b1']);
    await expect(t.service.approve(ADMIN, 'b1')).rejects.toMatchObject({ code: 'ALREADY_APPROVED' });
    expect(t.posted).toEqual(['b1']);
  });
});
