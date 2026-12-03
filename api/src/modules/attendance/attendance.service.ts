import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { ConflictError, NotFoundError, ValidationError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { LessonPolicy } from '../../domain/LessonPolicy.js';
import type { Clock } from '../../lib/clock.js';
import type { ILessonRepository } from '../lessons/lesson.repository.js';
import type { ILogbookRepository } from '../logbooks/logbook.repository.js';
import type { IAttendanceRepository } from './attendance.repository.js';
import type { AttendanceMarkDto } from './attendance.dto.js';
import { toMarks } from './attendance.mapper.js';

export interface AttendanceRepos {
  attendance: IAttendanceRepository;
  lessons: ILessonRepository;
  logbooks: ILogbookRepository;
}

/** I1 attendance: shown to the student and the admin; never changes debits (D1). */
export class AttendanceService {
  constructor(
    private readonly uow: IUnitOfWork<AttendanceRepos>,
    private readonly clock: Clock,
  ) {}

  async save(
    tutor: AuthUser,
    lessonId: string,
    records: { enrollmentId: string; present: boolean; note?: string }[],
  ): Promise<AttendanceMarkDto[]> {
    return this.uow.run(async ({ attendance, lessons, logbooks }) => {
      const lesson = await lessons.find(lessonId);
      if (!lesson || lesson.tutor_id !== tutor.id || !lesson.is_active)
        throw new NotFoundError('Lesson not found.');
      LessonPolicy.assertEnded(lesson, this.clock.now());
      const logbook = await logbooks.findByClassMonth(lesson.class_id, lesson.month);
      if (logbook && !logbook.tutor_can_edit)
        throw new ConflictError('LOGBOOK_LOCKED', 'This month’s logbook is locked.');
      const roster = await attendance.rosterFor([lessonId]);
      const allowed = new Set(roster.map((r) => r.enrollment_id));
      if (records.some((r) => !allowed.has(r.enrollmentId))) {
        throw new ValidationError('Only students of this lesson can be marked.');
      }
      await attendance.upsert(lessonId, records, tutor.id);
      return toMarks(await attendance.rosterFor([lessonId]), lessonId);
    });
  }

  /** Admin attendance report for a class: every lesson with each student's mark. */
  async forClass(classId: string) {
    return this.uow.read(async ({ attendance, lessons }) => {
      const list = (
        await lessons.list({ classId, onlyActive: true, startsBefore: this.clock.now() }, undefined, 100)
      ).filter((l) => l.ends_at <= this.clock.now());
      const rows = await attendance.rosterFor(list.map((l) => l.id));
      return {
        items: list.map((l) => ({
          lessonId: l.id,
          startsAt: l.starts_at.toISOString(),
          endsAt: l.ends_at.toISOString(),
          marks: toMarks(rows, l.id),
        })),
      };
    });
  }
}
