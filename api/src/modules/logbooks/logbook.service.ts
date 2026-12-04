import { REVIEW_ACTION, NOTIFICATION_KIND, LOGBOOK_STATUS } from '../../core/codes.generated.js';
import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { ConflictError, NotFoundError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { toList, type List } from '../../core/http/listing.js';
import { LessonPolicy } from '../../domain/LessonPolicy.js';
import { LogbookStateMachine } from '../../domain/LogbookStateMachine.js';
import { WibMonth } from '../../domain/WibMonth.js';
import type { Clock } from '../../lib/clock.js';
import type { NotificationService } from '../notifications/notification.service.js';
import { outbox } from '../notifications/notifier.js';
import type { IAuditRepository } from '../audit/audit.repository.js';
import type { IClassRepository } from '../classes/class.repository.js';
import type { IEarningsRepository } from '../earnings/earnings.repository.js';
import type { EarningsService } from '../earnings/earnings.service.js';
import type { EarningsPreviewDto } from '../earnings/earnings.dto.js';
import type { IEnrollmentRepository } from '../enrollments/enrollment.repository.js';
import type { ILessonRepository } from '../lessons/lesson.repository.js';
import type { IAttendanceRepository } from '../attendance/attendance.repository.js';
import { toMarks } from '../attendance/attendance.mapper.js';
import { toLessonDto } from '../lessons/lesson.mapper.js';
import type { EntryFields, ILogbookRepository, LogbookRow } from './logbook.repository.js';
import type {
  ListLogbooksDto,
  LogbookDetailDto,
  LogbookSummaryDto,
  StudentLogbookDto,
  TutorLogbookDto,
  TutorLogbookListDto,
  TutorLogbookRowDto,
} from './logbook.dto.js';
import { toEntryDto, toLogbookSummaryDto, toReviewDto, toTutorLogbookRowDto } from './logbook.mapper.js';

export interface LogbookRepos {
  logbooks: ILogbookRepository;
  lessons: ILessonRepository;
  classes: IClassRepository;
  enrollments: IEnrollmentRepository;
  earnings: IEarningsRepository;
  attendance: IAttendanceRepository;
  audit: IAuditRepository;
}

export class LogbookService {
  notifier: NotificationService | undefined;

  constructor(
    private readonly uow: IUnitOfWork<LogbookRepos>,
    private readonly earnings: EarningsService,
    private readonly clock: Clock,
  ) {}

  /** Tutor month view. After a reassignment the previous tutor sees only their own lessons (D2). */
  async tutorMonth(tutor: AuthUser, classId: string, monthKey: string): Promise<TutorLogbookDto> {
    const month = WibMonth.parse(monthKey);
    const now = this.clock.now();
    return this.uow.read(async ({ logbooks, lessons, classes, attendance }) => {
      const cls = await classes.findById(classId);
      if (!cls) throw new NotFoundError('Class not found.');
      const isClassTutor = cls.tutor_id === tutor.id;
      const all = await lessons.list({ classId, month: month.dateKey, onlyActive: true }, undefined, 200);
      const visible = isClassTutor ? all : all.filter((l) => l.tutor_id === tutor.id);
      if (!isClassTutor && visible.length === 0) throw new NotFoundError('Class not found.');

      const logbook = await logbooks.findByClassMonth(classId, month.dateKey);
      const [entries, reviews, missing, marks] = await Promise.all([
        logbook ? logbooks.entries(logbook.id) : Promise.resolve([]),
        logbook ? logbooks.reviews(logbook.id) : Promise.resolve([]),
        logbooks.missing(classId, month.dateKey, now),
        attendance.rosterFor(visible.map((l) => l.id)),
      ]);
      const canEdit = logbook ? logbook.tutor_can_edit : true;
      const monthEnded = month.hasEnded(now);
      return {
        id: logbook?.id ?? null,
        classId,
        className: cls.name,
        month: month.key,
        status: logbook?.status ?? LOGBOOK_STATUS.draft,
        canEdit,
        isClassTutor,
        submit: {
          allowed: Boolean(logbook) && isClassTutor && canEdit && monthEnded && missing.length === 0,
          monthEnded,
          missing: missing.map((m) => ({
            lessonId: m.id,
            startsAt: m.starts_at.toISOString(),
            ended: m.ended,
          })),
        },
        lessons: visible.map((l) => {
          const entry = entries.find((e) => e.lesson_id === l.id);
          return {
            lesson: toLessonDto(l),
            entry: entry ? toEntryDto(entry) : null,
            attendance: toMarks(marks, l.id),
          };
        }),
        reviews: reviews.map(toReviewDto),
      };
    });
  }

  /** B5.5: the tutor who taught an ended lesson writes its entry in the month's logbook. */
  async upsertEntry(tutor: AuthUser, lessonId: string, fields: EntryFields): Promise<TutorLogbookDto> {
    const lesson = await this.uow.run(async ({ lessons, logbooks }) => {
      const lesson = await lessons.find(lessonId);
      if (!lesson || lesson.tutor_id !== tutor.id || !lesson.is_active)
        throw new NotFoundError('Lesson not found.');
      LessonPolicy.assertEnded(lesson, this.clock.now());
      const logbookId = await logbooks.getOrCreate(lesson.class_id, lesson.month);
      // The entry guard trigger refuses a submitted or approved logbook (LOGBOOK_LOCKED).
      await logbooks.upsertEntry(logbookId, lessonId, tutor.id, fields);
      return lesson;
    });
    return this.tutorMonth(tutor, lesson.class_id, WibMonth.fromDateKey(lesson.month).key);
  }

  /** B5.6: only the class's tutor, only after the month ends in WIB, only when complete. */
  async submit(tutor: AuthUser, logbookId: string): Promise<LogbookSummaryDto> {
    const now = this.clock.now();
    await this.uow.run(async ({ logbooks, audit }) => {
      const logbook = await logbooks.lock(logbookId);
      if (!logbook || logbook.class_tutor_id !== tutor.id) throw new NotFoundError('Logbook not found.');
      const month = WibMonth.fromDateKey(logbook.month);
      if (!month.hasEnded(now)) {
        throw new ConflictError(
          'MONTH_NOT_ENDED',
          `You can submit ${month.key} once the month has ended. Lessons can still be added.`,
        );
      }
      const missing = await logbooks.missing(logbook.class_id, logbook.month, now);
      if (missing.length > 0) {
        throw new ConflictError('LOGBOOK_INCOMPLETE', 'Some lessons still need an entry.', {
          missing: missing.map((m) => ({
            lessonId: m.id,
            startsAt: m.starts_at.toISOString(),
            endsAt: m.ends_at.toISOString(),
          })),
        });
      }
      const status = LogbookStateMachine.submit(logbook.status);
      await logbooks.setStatus(logbookId, { status, submitted_at: now, submitted_by: tutor.id });
      await audit.record({
        actorId: tutor.id,
        action: 'logbook.submit',
        entity: 'logbook',
        entityId: logbookId,
      });
    });
    return this.summary(logbookId);
  }

  list(q: ListLogbooksDto['query']): Promise<List<LogbookSummaryDto>> {
    return this.uow.read(async ({ logbooks }) => toList(await logbooks.search(q), q, toLogbookSummaryDto));
  }

  /** Every (class, month) of the tutor's classes with lessons or a logbook, urgent first by default. */
  tutorList(tutor: AuthUser, q: TutorLogbookListDto['query']): Promise<List<TutorLogbookRowDto>> {
    return this.uow.read(async ({ logbooks }) =>
      toList(await logbooks.tutorList(tutor.id, this.clock.now(), q), q, toTutorLogbookRowDto),
    );
  }

  async detail(id: string): Promise<LogbookDetailDto> {
    return this.uow.read(async ({ logbooks, lessons }) => {
      const logbook = await logbooks.find(id);
      if (!logbook) throw new NotFoundError('Logbook not found.');
      const [list, entries, reviews] = await Promise.all([
        lessons.list({ classId: logbook.class_id, month: logbook.month, onlyActive: true }, undefined, 200),
        logbooks.entries(id),
        logbooks.reviews(id),
      ]);
      return {
        ...toLogbookSummaryDto(logbook),
        lessons: list.map((l) => {
          const entry = entries.find((e) => e.lesson_id === l.id);
          return { lesson: toLessonDto(l), entry: entry ? toEntryDto(entry) : null };
        }),
        reviews: reviews.map(toReviewDto),
      };
    });
  }

  async preview(id: string): Promise<EarningsPreviewDto> {
    if (!(await this.uow.read(({ logbooks }) => logbooks.find(id))))
      throw new NotFoundError('Logbook not found.');
    return this.earnings.previewLines(id);
  }

  /** B5.8: earnings post once per lesson; approving again is ALREADY_APPROVED and adds nothing. */
  async approve(
    admin: AuthUser,
    id: string,
  ): Promise<{ logbook: LogbookSummaryDto; earnings: EarningsPreviewDto }> {
    const now = this.clock.now();
    const earnings = await this.uow.run(async (repos) => {
      const logbook = await repos.logbooks.lock(id);
      if (!logbook) throw new NotFoundError('Logbook not found.');
      const status = LogbookStateMachine.approve(logbook.status);
      const posted = await this.earnings.post(repos, id, now);
      await repos.logbooks.setStatus(id, { status, approved_at: now, approved_by: admin.id });
      await repos.logbooks.addReview({
        logbookId: id,
        adminId: admin.id,
        action: REVIEW_ACTION.approve,
        note: null,
        entryNotes: {},
      });
      await repos.audit.record({
        actorId: admin.id,
        action: 'logbook.approve',
        entity: 'logbook',
        entityId: id,
        before: { status: logbook.status },
        after: { status, earningsTotal: posted.total, lessons: posted.lines.length },
      });
      // Students learn the logbook is readable only now, never its content before approval (A6).
      const box = outbox(repos);
      if (box) {
        await this.notifier?.queue(
          box,
          NOTIFICATION_KIND.logbook_approved,
          await box.classStudents(logbook.class_id),
          {
            className: logbook.class_name,
            month: WibMonth.fromDateKey(logbook.month).key,
          },
        );
      }
      return posted;
    });
    this.notifier?.flush();
    return { logbook: await this.summary(id), earnings };
  }

  /** D4: admins never edit the tutor's text; they send it back with notes. */
  async requestChanges(
    admin: AuthUser,
    id: string,
    note: string,
    entryNotes: Record<string, string>,
  ): Promise<LogbookSummaryDto> {
    await this.uow.run(async (repos) => {
      const { logbooks, audit } = repos;
      const logbook = await logbooks.lock(id);
      if (!logbook) throw new NotFoundError('Logbook not found.');
      const status = LogbookStateMachine.requestChanges(logbook.status);
      await this.notifier?.queue(
        outbox(repos),
        NOTIFICATION_KIND.changes_requested,
        [logbook.class_tutor_id],
        {
          className: logbook.class_name,
          month: WibMonth.fromDateKey(logbook.month).key,
          note,
        },
      );
      await logbooks.setStatus(id, { status });
      await logbooks.addReview({
        logbookId: id,
        adminId: admin.id,
        action: REVIEW_ACTION.request_changes,
        note,
        entryNotes,
      });
      await audit.record({
        actorId: admin.id,
        action: 'logbook.request_changes',
        entity: 'logbook',
        entityId: id,
        reason: note,
      });
    });
    this.notifier?.flush();
    return this.summary(id);
  }

  /** A6: approved only, paid classes; after the enrollment ends, only months with an active package. */
  async studentList(student: AuthUser, classId: string) {
    return this.uow.read(async (repos) => {
      const window = await this.studentWindow(repos, student, classId);
      const rows = await repos.logbooks.list(
        { classId, onlyVisibleToStudents: true, ...window },
        undefined,
        100,
      );
      return {
        items: rows
          .map((r) => ({
            id: r.id,
            month: WibMonth.fromDateKey(r.month).key,
            approvedAt: r.approved_at?.toISOString() ?? null,
          }))
          .sort((a, b) => b.month.localeCompare(a.month)),
      };
    });
  }

  async studentDetail(student: AuthUser, id: string): Promise<StudentLogbookDto> {
    return this.uow.read(async (repos) => {
      const logbook = await repos.logbooks.find(id);
      if (!logbook) throw new NotFoundError('Logbook not found.');
      const window = await this.studentWindow(repos, student, logbook.class_id);
      const [visible] = await repos.logbooks.list(
        { classId: logbook.class_id, onlyVisibleToStudents: true, ...clamp(window, logbook) },
        undefined,
        1,
      );
      if (!visible) throw new NotFoundError('Logbook not found.');
      const [entries, lessons] = await Promise.all([
        repos.logbooks.entries(id),
        repos.lessons.list({ classId: logbook.class_id, month: logbook.month }, undefined, 200),
      ]);
      return {
        id,
        classId: logbook.class_id,
        className: logbook.class_name,
        month: WibMonth.fromDateKey(logbook.month).key,
        approvedAt: logbook.approved_at?.toISOString() ?? null,
        entries: entries.map((e) => {
          const l = lessons.find((x) => x.id === e.lesson_id)!;
          return {
            ...toEntryDto(e),
            lessonStartsAt: l.starts_at.toISOString(),
            lessonEndsAt: l.ends_at.toISOString(),
          };
        }),
      };
    });
  }

  private async studentWindow(
    repos: LogbookRepos,
    student: AuthUser,
    classId: string,
  ): Promise<{ monthFrom?: Date; monthTo?: Date }> {
    const [access] = await repos.enrollments.listAccessible(student.id, this.clock.now(), classId);
    if (access) return {};
    const latest = await repos.enrollments.findLatest(classId, student.id);
    if (!latest?.activated_at) throw new NotFoundError('Class not found.');
    return {
      monthFrom: WibMonth.of(latest.activated_at).dateKey,
      monthTo: WibMonth.of(latest.ended_at ?? this.clock.now()).dateKey,
    };
  }

  private async summary(id: string): Promise<LogbookSummaryDto> {
    const row = await this.uow.read(({ logbooks }) => logbooks.find(id));
    if (!row) throw new NotFoundError('Logbook not found.');
    return toLogbookSummaryDto(row);
  }
}

/** Pins the query to one logbook's month, inside the student's window (empty when outside it). */
function clamp(window: { monthFrom?: Date; monthTo?: Date }, logbook: LogbookRow) {
  const from = window.monthFrom && window.monthFrom > logbook.month ? window.monthFrom : logbook.month;
  const to = window.monthTo && window.monthTo < logbook.month ? window.monthTo : logbook.month;
  return { monthFrom: from, monthTo: to };
}
