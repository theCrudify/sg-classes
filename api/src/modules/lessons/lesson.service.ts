import { LESSON_STATUS, ROLE, NOTIFICATION_KIND } from '../../core/codes.generated.js';
import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { AppError, ConflictError, NotFoundError, ValidationError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { LessonPolicy } from '../../domain/LessonPolicy.js';
import type { Clock } from '../../lib/clock.js';
import type { NotificationService } from '../notifications/notification.service.js';
import { outbox } from '../notifications/notifier.js';
import { wib } from '../notifications/format.js';
import type { IAuditRepository } from '../audit/audit.repository.js';
import type { IClassRepository } from '../classes/class.repository.js';
import type { ILessonRepository, LessonRow } from './lesson.repository.js';
import type { ListAdminLessonsDto, ListTutorLessonsDto, StaffLessonDto } from './lesson.dto.js';
import { decodeLessonCursor } from './lesson.cursor.js';
import { toLessonPage, toStaffLessonDto } from './lesson.mapper.js';

export interface LessonRepos {
  lessons: ILessonRepository;
  classes: IClassRepository;
  audit: IAuditRepository;
}

/** Reactivates students whose hours came back (a void can lift a student out of exhausted). */
export interface IBalanceRestorer {
  restoreExhausted(lessonId: string): Promise<void>;
}

export class LessonService {
  notifier: NotificationService | undefined;

  constructor(
    private readonly uow: IUnitOfWork<LessonRepos>,
    private readonly clock: Clock,
  ) {}

  /** A tutor's own lessons; after a reassignment, only the lessons they taught (A6). */
  listForTutor(tutor: AuthUser, q: ListTutorLessonsDto['query']) {
    return this.uow.read(async ({ lessons }) =>
      toLessonPage(
        await lessons.list(
          { tutorId: tutor.id, from: q.from, to: q.to },
          decodeLessonCursor(q.cursor),
          q.limit + 1,
        ),
        q.limit,
        toStaffLessonDto,
      ),
    );
  }

  listForAdmin(q: ListAdminLessonsDto['query']) {
    return this.uow.read(async ({ lessons }) =>
      toLessonPage(
        await lessons.list(
          { classId: q.classId, from: q.from, to: q.to },
          decodeLessonCursor(q.cursor),
          q.limit + 1,
        ),
        q.limit,
        toStaffLessonDto,
      ),
    );
  }

  /**
   * B5.4. Past times are allowed (backfill) while the month's logbook is a draft; the
   * duration, month-lock and overlap rules are also enforced by the database.
   */
  async schedule(tutor: AuthUser, classId: string, startsAt: Date, endsAt: Date): Promise<StaffLessonDto> {
    const id = await this.uow.run(async ({ lessons, classes }) => {
      const cls = await classes.findById(classId);
      if (!cls || cls.tutor_id !== tutor.id || !cls.accepts_enrollment)
        throw new NotFoundError('Class not found.');
      await this.assertFree(lessons, tutor.id, startsAt, endsAt);
      return lessons.insert({
        classId,
        tutorId: tutor.id,
        startsAt,
        endsAt,
        rate: cls.tutor_rate,
        createdBy: tutor.id,
      });
    });
    return toStaffLessonDto((await this.uow.read(({ lessons }) => lessons.find(id)))!);
  }

  /** Cancel before start: tutor for own lessons, or admin. No debit, no earnings, no entry. */
  async cancel(actor: AuthUser, id: string, reason: string): Promise<StaffLessonDto> {
    await this.uow.run(async (repos) => {
      const { lessons, audit } = repos;
      const lesson = await lessons.lock(id);
      if (!lesson || (actor.role !== ROLE.admin && lesson.tutor_id !== actor.id))
        throw new NotFoundError('Lesson not found.');
      if (!lesson.is_active)
        throw new ConflictError('LESSON_ALREADY_STARTED', 'This lesson is already cancelled or voided.');
      LessonPolicy.assertNotStarted(lesson, this.clock.now());
      await lessons.update(id, { status: LESSON_STATUS.cancelled, status_reason: reason });
      await audit.record({
        actorId: actor.id,
        action: 'lesson.cancel',
        entity: 'lesson',
        entityId: id,
        reason,
      });
      const box = outbox(repos);
      if (box) {
        await this.notifier?.queue(
          box,
          NOTIFICATION_KIND.lesson_changed,
          await box.classStudents(lesson.class_id),
          {
            className: lesson.class_name,
            change: 'cancelled',
            when: wib(lesson.starts_at),
          },
        );
      }
    });
    this.notifier?.flush();
    return this.view(id);
  }

  /**
   * D3 reschedule (tutor or admin) and D2 substitute (admin): before the lesson starts, under
   * the same overlap and month-lock rules; enrolled students are told.
   */
  async change(
    actor: AuthUser,
    id: string,
    patch: { startsAt?: Date; endsAt?: Date; tutorId?: string },
  ): Promise<StaffLessonDto> {
    await this.uow.run(async (repos) => {
      const { lessons, classes, audit } = repos;
      const lesson = await lessons.lock(id);
      if (!lesson || !lesson.is_active || (actor.role !== ROLE.admin && lesson.tutor_id !== actor.id)) {
        throw new NotFoundError('Lesson not found.');
      }
      const now = this.clock.now();
      LessonPolicy.assertNotStarted(lesson, now);
      const startsAt = patch.startsAt ?? lesson.starts_at;
      const endsAt = patch.endsAt ?? lesson.ends_at;
      if (endsAt <= startsAt)
        throw new AppError('INVALID_LESSON_TIME', 'The end time must be after the start time.');
      if (startsAt <= now)
        throw new ConflictError('LESSON_ALREADY_STARTED', 'Move a lesson to a time that has not started.');
      const tutorId = patch.tutorId ?? lesson.tutor_id;
      if (tutorId !== lesson.tutor_id && !(await classes.isTutor(tutorId))) {
        throw new ValidationError('Choose a tutor account.', {
          fieldErrors: { 'body.tutorId': ['Choose a tutor account.'] },
        });
      }
      await this.assertFree(lessons, tutorId, startsAt, endsAt, id);
      await lessons.update(id, { starts_at: startsAt, ends_at: endsAt, tutor_id: tutorId });
      await audit.record({
        actorId: actor.id,
        action: tutorId !== lesson.tutor_id ? 'lesson.substitute' : 'lesson.reschedule',
        entity: 'lesson',
        entityId: id,
        before: { startsAt: lesson.starts_at, endsAt: lesson.ends_at, tutorId: lesson.tutor_id },
        after: { startsAt, endsAt, tutorId },
      });
      const box = outbox(repos);
      if (box) {
        await this.notifier?.queue(
          box,
          NOTIFICATION_KIND.lesson_changed,
          await box.classStudents(lesson.class_id),
          {
            className: lesson.class_name,
            change: tutorId !== lesson.tutor_id ? 'substitute' : 'rescheduled',
            when: wib(startsAt),
          },
        );
      }
    });
    this.notifier?.flush();
    return this.view(id);
  }

  /** D3 void (after end): reverses every debit and removes the draft entry. */
  async void(
    admin: AuthUser,
    id: string,
    reason: string,
    restorer?: IBalanceRestorer,
  ): Promise<StaffLessonDto> {
    await this.uow.run(async ({ lessons, audit }) => {
      const lesson = await lessons.lock(id);
      if (!lesson) throw new NotFoundError('Lesson not found.');
      if (!lesson.is_active)
        throw new ConflictError('LESSON_NOT_ENDED', 'This lesson is already cancelled or voided.');
      LessonPolicy.assertEnded(lesson, this.clock.now());
      await lessons.update(id, { status: LESSON_STATUS.voided, status_reason: reason });
      const credited = await lessons.reverseDebits(id, admin.id);
      await lessons.removeEntry(id);
      await audit.record({
        actorId: admin.id,
        action: 'lesson.void',
        entity: 'lesson',
        entityId: id,
        reason,
        after: { credited },
      });
    });
    await restorer?.restoreExhausted(id);
    return this.view(id);
  }

  private async assertFree(
    lessons: ILessonRepository,
    tutorId: string,
    startsAt: Date,
    endsAt: Date,
    exceptId?: string,
  ) {
    const clash = await lessons.findOverlap(tutorId, startsAt, endsAt, exceptId);
    if (clash) throw overlap(clash);
  }

  private async view(id: string): Promise<StaffLessonDto> {
    const row = await this.uow.read(({ lessons }) => lessons.find(id));
    if (!row) throw new NotFoundError('Lesson not found.');
    return toStaffLessonDto(row);
  }
}

/** LESSON_OVERLAP names the conflicting lesson so the form can show it (C3). */
export function overlap(clash: LessonRow): ConflictError {
  return new ConflictError('LESSON_OVERLAP', `You already teach ${clash.class_name} at that time.`, {
    conflictingLesson: {
      id: clash.id,
      className: clash.class_name,
      startsAt: clash.starts_at.toISOString(),
      endsAt: clash.ends_at.toISOString(),
    },
  });
}
