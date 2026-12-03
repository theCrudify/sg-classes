import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { FixedClock } from '../../lib/clock.js';
import { ADMIN, FakeAudit, fakeSettings } from '../../../tests/fakes/settings.js';
import type { ClassFields, ClassRow, IClassRepository, LessonClash } from './class.repository.js';
import { ClassService } from './class.service.js';

const now = new Date('2026-12-03T03:00:00Z');
const base: ClassRow = {
  id: 'math',
  name: 'Math',
  description: '',
  tutor_id: 'ayu',
  tutor_name: 'Ayu',
  capacity: 2,
  package_hours: 12,
  status: 'active',
  accepts_enrollment: true,
  student_rate: 150000n,
  tutor_rate: 100000n,
  seats_taken: 2,
  created_at: now,
  updated_at: now,
};

function setup(opts: { clashes?: LessonClash[]; live?: number; future?: number } = {}) {
  const calls: string[] = [];
  let row = { ...base };
  const classes = {
    findById: async () => row,
    lock: async () => row,
    isTutor: async () => true,
    tutorClashes: async () => opts.clashes ?? [],
    countFutureLessons: async () => opts.future ?? 0,
    countLiveEnrollments: async () => opts.live ?? 0,
    countInvoices: async () => 3,
    moveFutureLessons: async () => void calls.push('move'),
    repriceFutureLessons: async () => void calls.push('reprice'),
    updateRates: async () => void calls.push('rates'),
    update: async (_id: string, f: ClassFields) => {
      row = { ...row, ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined)) };
    },
  } as unknown as IClassRepository;
  const audit = new FakeAudit();
  const clock = new FixedClock(now);
  return {
    service: new ClassService(
      new FakeUnitOfWork({ classes, packages: { upsert: async () => undefined } as never, audit }),
      fakeSettings({}, clock),
      clock,
    ),
    calls,
    audit,
  };
}

describe('ClassService change plan (D2)', () => {
  it('preview and update share one plan: a tutor-rate change reprices future lessons only', async () => {
    const t = setup({ future: 4 });
    const impact = await t.service.previewChange('math', { tutorRate: 120000, confirmUnprofitable: false });
    expect(impact).toMatchObject({ futureLessonsRepriced: 4, issuedInvoicesUnchanged: 3, blockers: [] });
    expect(t.calls).toEqual([]);
    await t.service.update(ADMIN, 'math', { tutorRate: 120000, confirmUnprofitable: false });
    expect(t.calls).toEqual(['reprice', 'rates']);
    expect(t.audit.entries[0]).toMatchObject({
      action: 'class.update',
      before: { tutorRate: 100000 },
      after: { tutorRate: 120000 },
    });
  });

  it('refuses capacity below seats taken', async () => {
    await expect(
      setup().service.update(ADMIN, 'math', { capacity: 1, confirmUnprofitable: false }),
    ).rejects.toMatchObject({ code: 'CAPACITY_BELOW_ENROLLED' });
  });

  it('refuses a tutor change that clashes and lists the clashes', async () => {
    const clash = {
      lesson_id: 'l1',
      starts_at: now,
      ends_at: now,
      clashing_lesson_id: 'l2',
      clashing_class_name: 'Science',
      clashing_starts_at: now,
      clashing_ends_at: now,
    };
    const t = setup({ clashes: [clash], future: 1 });
    const impact = await t.service.previewChange('math', { tutorId: 'bima', confirmUnprofitable: false });
    expect(impact.blockers[0]).toMatchObject({
      code: 'TUTOR_SCHEDULE_CONFLICT',
      details: { conflicts: [expect.objectContaining({ clashingClassName: 'Science' })] },
    });
    await expect(
      t.service.update(ADMIN, 'math', { tutorId: 'bima', confirmUnprofitable: false }),
    ).rejects.toMatchObject({ code: 'TUTOR_SCHEDULE_CONFLICT' });
  });

  it('moves future lessons to a free new tutor in the same transaction', async () => {
    const t = setup({ future: 2 });
    await t.service.update(ADMIN, 'math', { tutorId: 'bima', confirmUnprofitable: false });
    expect(t.calls).toContain('move');
  });

  it('refuses to archive with live students or upcoming lessons (D8)', async () => {
    await expect(
      setup({ live: 1 }).service.update(ADMIN, 'math', { status: 'archived', confirmUnprofitable: false }),
    ).rejects.toMatchObject({ code: 'CLASS_NOT_ARCHIVABLE' });
  });
});
