import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { FixedClock } from '../../lib/clock.js';
import type { ILessonRepository } from '../lessons/lesson.repository.js';
import type { ILogbookRepository } from '../logbooks/logbook.repository.js';
import type { IAttendanceRepository, RosterMarkRow } from './attendance.repository.js';
import { AttendanceService } from './attendance.service.js';

const AYU: AuthUser = { id: 'ayu', email: 'a', fullName: 'Ayu', role: 'tutor', preferredLocale: null };

function setup(locked = false) {
  const saved: unknown[] = [];
  let roster: RosterMarkRow[] = [
    { lesson_id: 'l1', enrollment_id: 'e1', student_name: 'Citra', present: null, note: null },
  ];
  const attendance: IAttendanceRepository = {
    rosterFor: async () => roster,
    upsert: async (_l, records) => {
      saved.push(...records);
      roster = roster.map((r) => ({ ...r, present: records[0]!.present }));
    },
    forEnrollment: async () => new Map(),
  };
  const lessons = {
    find: async () => ({
      id: 'l1',
      tutor_id: 'ayu',
      is_active: true,
      class_id: 'c',
      month: new Date(),
      starts_at: new Date('2026-12-01T07:00Z'),
      ends_at: new Date('2026-12-01T08:30Z'),
    }),
  } as unknown as ILessonRepository;
  const logbooks = {
    findByClassMonth: async () => (locked ? { tutor_can_edit: false } : null),
  } as unknown as ILogbookRepository;
  return {
    saved,
    service: new AttendanceService(
      new FakeUnitOfWork({ attendance, lessons, logbooks }),
      new FixedClock(new Date('2026-12-03T00:00Z')),
    ),
  };
}

describe('AttendanceService', () => {
  it('records an absence for a student of the lesson', async () => {
    const t = setup();
    const marks = await t.service.save(AYU, 'l1', [{ enrollmentId: 'e1', present: false }]);
    expect(marks[0]).toMatchObject({ studentName: 'Citra', present: false });
  });

  it('refuses a student who was not in the lesson, and a locked month', async () => {
    await expect(
      setup().service.save(AYU, 'l1', [{ enrollmentId: 'x', present: true }]),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    await expect(
      setup(true).service.save(AYU, 'l1', [{ enrollmentId: 'e1', present: true }]),
    ).rejects.toMatchObject({ code: 'LOGBOOK_LOCKED' });
  });
});
