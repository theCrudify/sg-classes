import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { FixedClock } from '../../lib/clock.js';
import { ADMIN, FakeAudit } from '../../../tests/fakes/settings.js';
import type { IClassRepository } from '../classes/class.repository.js';
import type { ILessonRepository, LessonChange, LessonRow } from './lesson.repository.js';
import { LessonService } from './lesson.service.js';

const now = new Date('2026-12-03T03:00:00Z');
const AYU: AuthUser = { id: 'ayu', email: 'a', fullName: 'Ayu', role: 'tutor', preferredLocale: null };
const BIMA: AuthUser = { ...AYU, id: 'bima' };
const lesson = (starts: string, ends: string): LessonRow => ({
  id: 'l1',
  class_id: 'math',
  class_name: 'Math',
  tutor_id: 'ayu',
  tutor_name: 'Ayu',
  starts_at: new Date(starts),
  ends_at: new Date(ends),
  month: new Date('2026-12-01'),
  tutor_rate_snapshot: 100000n,
  status: 'scheduled',
  is_active: true,
  status_reason: null,
  has_entry: false,
});

function setup(row: LessonRow, clash: LessonRow | null = null) {
  const changes: LessonChange[] = [];
  const reversed: string[] = [];
  const lessons = {
    find: async () => row,
    lock: async () => row,
    findOverlap: async () => clash,
    insert: async () => 'l2',
    update: async (_id: string, c: LessonChange) => void changes.push(c),
    reverseDebits: async (id: string) => (reversed.push(id), 2),
    removeEntry: async () => undefined,
  } as unknown as ILessonRepository;
  const classes = {
    findById: async () => ({ id: 'math', tutor_id: 'ayu', accepts_enrollment: true, tutor_rate: 100000n }),
  } as unknown as IClassRepository;
  const service = new LessonService(
    new FakeUnitOfWork({ lessons, classes, audit: new FakeAudit() }),
    new FixedClock(now),
  );
  return { service, changes, reversed };
}

describe('LessonService', () => {
  const future = lesson('2026-12-04T07:00Z', '2026-12-04T08:30Z');
  const past = lesson('2026-12-01T07:00Z', '2026-12-01T08:30Z');

  it('schedules only in the tutor’s own class and names a clashing lesson', async () => {
    await expect(
      setup(future).service.schedule(BIMA, 'math', future.starts_at, future.ends_at),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(
      setup(future, { ...past, class_name: 'Physics' }).service.schedule(
        AYU,
        'math',
        future.starts_at,
        future.ends_at,
      ),
    ).rejects.toMatchObject({
      code: 'LESSON_OVERLAP',
      details: { conflictingLesson: { className: 'Physics' } },
    });
  });

  it('cancels only before start, and only the tutor’s own lesson', async () => {
    const t = setup(future);
    await t.service.cancel(AYU, 'l1', 'sick');
    expect(t.changes[0]).toEqual({ status: 'cancelled', status_reason: 'sick' });
    await expect(setup(future).service.cancel(BIMA, 'l1', 'x')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(setup(past).service.cancel(AYU, 'l1', 'x')).rejects.toMatchObject({
      code: 'LESSON_ALREADY_STARTED',
    });
  });

  it('voids only after end and reverses its debits', async () => {
    const t = setup(past);
    await t.service.void(ADMIN, 'l1', 'duplicate');
    expect(t.changes[0]?.status).toBe('voided');
    expect(t.reversed).toEqual(['l1']);
    await expect(setup(future).service.void(ADMIN, 'l1', 'x')).rejects.toMatchObject({
      code: 'LESSON_NOT_ENDED',
    });
  });
});
