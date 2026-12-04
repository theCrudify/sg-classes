import { CLASS_STATUS } from '../../core/codes.generated.js';
import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { AppError, NotFoundError, ValidationError } from '../../core/errors/AppError.js';
import type { ErrorCode } from '../../core/errors/errorCodes.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { decodeCursor, toPage, type Page } from '../../core/http/pagination.js';
import { SeatPolicy } from '../../domain/SeatPolicy.js';
import type { Clock } from '../../lib/clock.js';
import type { IAuditRepository } from '../audit/audit.repository.js';
import type { IPackageRepository } from '../packages/package.repository.js';
import { toPackageDto } from '../packages/package.mapper.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { ClassRow, IClassRepository } from './class.repository.js';
import type {
  AdminClassDto,
  CatalogClassDto,
  ClassStudentsDto,
  ChangeImpactDto,
  ClassPatchDto,
  CreateClassDto,
  ListClassesDto,
  TutorClassDetailDto,
  TutorClassDto,
} from './class.dto.js';
import { toAdminClassDto, toCatalogDto, toTutorClassDto } from './class.mapper.js';

export interface ClassRepos {
  classes: IClassRepository;
  packages: IPackageRepository;
  audit: IAuditRepository;
}

interface Plan {
  impact: ChangeImpactDto;
  next: { studentRate: number; tutorRate: number; tutorId: string };
}

export class ClassService {
  constructor(
    private readonly uow: IUnitOfWork<ClassRepos>,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  list(query: ListClassesDto['query']): Promise<Page<AdminClassDto>> {
    return this.uow.read(async ({ classes }) => {
      const rows = await classes.list({ onlyOpen: false }, decodeCursor(query.cursor), query.limit + 1);
      return toPage(rows, query.limit, toAdminClassDto);
    });
  }

  /** D6: open classes with public fields only. */
  catalog(query: ListClassesDto['query']): Promise<Page<CatalogClassDto>> {
    return this.uow.read(async ({ classes, packages }) => {
      const rows = await classes.list({ onlyOpen: true }, decodeCursor(query.cursor), query.limit + 1);
      const offered = await packages.listForClasses(rows.map((r) => r.id));
      return toPage(rows, query.limit, (r) => ({
        ...toCatalogDto(r),
        packages: offered.filter((p) => p.class_id === r.id).map((p) => toPackageDto(p, r.student_rate)),
      }));
    });
  }

  /** Classes assigned to the tutor now; past classes stay reachable only through their own lessons. */
  tutorClasses(tutor: AuthUser, query: ListClassesDto['query']): Promise<Page<TutorClassDto>> {
    return this.uow.read(async ({ classes }) => {
      const rows = await classes.list(
        { onlyOpen: false, tutorId: tutor.id },
        decodeCursor(query.cursor),
        query.limit + 1,
      );
      return toPage(rows, query.limit, toTutorClassDto);
    });
  }

  async tutorClass(tutor: AuthUser, id: string): Promise<TutorClassDetailDto> {
    return this.uow.read(async ({ classes }) => {
      const row = await classes.findById(id);
      // Another tutor's class does not exist for this caller (404, never 403).
      if (!row || row.tutor_id !== tutor.id) throw new NotFoundError('Class not found.');
      // Hours, never money: the tutor plans lessons against what students have paid for.
      const [students, unsettled] = await Promise.all([classes.students(id), classes.unsettledMinutes(id)]);
      return {
        ...toTutorClassDto(row),
        unsettledMinutes: unsettled,
        roster: students.map((s) => ({
          fullName: s.full_name,
          status: s.status as TutorClassDetailDto['roster'][number]['status'],
          balanceMinutes: s.balance_minutes,
          afterScheduledMinutes: s.balance_minutes - unsettled,
        })),
      };
    });
  }

  async get(id: string): Promise<AdminClassDto> {
    const row = await this.uow.read(({ classes }) => classes.findById(id));
    if (!row) throw new NotFoundError('Class not found.');
    return toAdminClassDto(row);
  }

  /** Who is on the class: every live enrollment with its status and hours left. */
  async students(id: string): Promise<ClassStudentsDto> {
    return this.uow.read(async ({ classes }) => {
      if (!(await classes.findById(id))) throw new NotFoundError('Class not found.');
      const rows = await classes.students(id);
      return {
        items: rows.map((r) => ({
          enrollmentId: r.enrollment_id,
          studentId: r.student_id,
          fullName: r.full_name,
          email: r.email,
          status: r.status as ClassStudentsDto['items'][number]['status'],
          activatedAt: r.activated_at?.toISOString() ?? null,
          balanceMinutes: Number(r.balance_minutes),
        })),
      };
    });
  }

  tutors(): Promise<{ id: string; fullName: string }[]> {
    return this.uow.read(async ({ classes }) =>
      (await classes.listTutors()).map((t) => ({ id: t.id, fullName: t.full_name })),
    );
  }

  async create(admin: AuthUser, body: CreateClassDto['body']): Promise<AdminClassDto> {
    const packageHours = body.packageHours ?? (await this.settings.int('default_package_hours'));
    if (
      SeatPolicy.isUnprofitableWhenFull(body.capacity, body.studentRate, body.tutorRate) &&
      !body.confirmUnprofitable
    ) {
      throw unprofitable();
    }
    const id = await this.uow.run(async ({ classes, audit }) => {
      if (!(await classes.isTutor(body.tutorId))) throw notATutor();
      const id = await classes.create({ ...body, packageHours }, admin.id);
      await audit.record({
        actorId: admin.id,
        action: 'class.create',
        entity: 'class',
        entityId: id,
        after: { ...body, packageHours },
      });
      return id;
    });
    return this.get(id);
  }

  /** Dry run of update(): the same plan, nothing written (D2: every edit has an impact preview). */
  previewChange(id: string, patch: ClassPatchDto): Promise<ChangeImpactDto> {
    return this.uow.read(async (repos) => {
      const current = await repos.classes.findById(id);
      if (!current) throw new NotFoundError('Class not found.');
      return (await this.plan(repos, current, patch)).impact;
    });
  }

  async update(admin: AuthUser, id: string, patch: ClassPatchDto): Promise<AdminClassDto> {
    await this.uow.run(async (repos) => {
      const current = await repos.classes.lock(id);
      if (!current) throw new NotFoundError('Class not found.');
      const { impact, next } = await this.plan(repos, current, patch);
      const blocker = impact.blockers[0];
      if (blocker) throw new AppError(blocker.code as ErrorCode, blocker.message, blocker.details);

      const now = this.clock.now();
      if (next.tutorId !== current.tutor_id) await repos.classes.moveFutureLessons(id, next.tutorId, now);
      if (next.tutorRate !== Number(current.tutor_rate))
        await repos.classes.repriceFutureLessons(id, next.tutorRate, now);
      if (
        next.studentRate !== Number(current.student_rate) ||
        next.tutorRate !== Number(current.tutor_rate)
      ) {
        await repos.classes.updateRates(id, next, admin.id);
      }
      if (patch.packageHours && patch.packageHours !== current.package_hours) {
        await repos.packages.upsert(id, patch.packageHours, true);
      }
      await repos.classes.update(id, {
        name: patch.name,
        description: patch.description,
        tutor_id: patch.tutorId,
        capacity: patch.capacity,
        package_hours: patch.packageHours,
        status: patch.status,
      });
      await repos.audit.record({
        actorId: admin.id,
        action: patch.status === CLASS_STATUS.archived ? 'class.archive' : 'class.update',
        entity: 'class',
        entityId: id,
        before: Object.fromEntries(Object.entries(impact.changes).map(([k, v]) => [k, v.from])),
        after: Object.fromEntries(Object.entries(impact.changes).map(([k, v]) => [k, v.to])),
      });
    });
    return this.get(id);
  }

  private async plan(repos: ClassRepos, current: ClassRow, patch: ClassPatchDto): Promise<Plan> {
    const now = this.clock.now();
    const blockers: ChangeImpactDto['blockers'] = [];
    const block = (code: ErrorCode, message: string, details: Record<string, unknown> = {}) =>
      blockers.push({ code, message, details });

    const before = {
      name: current.name,
      description: current.description,
      tutorId: current.tutor_id,
      capacity: current.capacity,
      packageHours: current.package_hours,
      studentRate: Number(current.student_rate),
      tutorRate: Number(current.tutor_rate),
      status: current.status,
    };
    const after = {
      name: patch.name ?? before.name,
      description: patch.description ?? before.description,
      tutorId: patch.tutorId ?? before.tutorId,
      capacity: patch.capacity ?? before.capacity,
      packageHours: patch.packageHours ?? before.packageHours,
      studentRate: patch.studentRate ?? before.studentRate,
      tutorRate: patch.tutorRate ?? before.tutorRate,
      status: patch.status ?? before.status,
    };
    const changes: ChangeImpactDto['changes'] = {};
    for (const key of Object.keys(after) as (keyof typeof after)[]) {
      if (after[key] !== before[key]) changes[key] = { from: before[key], to: after[key] };
    }

    // D8: an archived class is read-only; it can only be reopened.
    if (!current.accepts_enrollment && Object.keys(changes).some((k) => k !== 'status')) {
      block('VALIDATION_FAILED', 'This class is archived and read-only. Reopen it first.');
    }
    if (after.capacity < current.seats_taken) {
      block(
        'CAPACITY_BELOW_ENROLLED',
        `${current.seats_taken} seats are taken, so capacity cannot go below that.`,
        {
          seatsTaken: current.seats_taken,
        },
      );
    }

    let futureLessonsReassigned = 0;
    if (changes.tutorId) {
      if (!(await repos.classes.isTutor(after.tutorId))) {
        block('VALIDATION_FAILED', 'Choose a tutor account.', {
          fieldErrors: { 'body.tutorId': ['Choose a tutor account.'] },
        });
      } else {
        const clashes = await repos.classes.tutorClashes(current.id, after.tutorId, now);
        if (clashes.length > 0) {
          block(
            'TUTOR_SCHEDULE_CONFLICT',
            'The new tutor already teaches at some of this class’s lesson times.',
            {
              conflicts: clashes.map((c) => ({
                lessonId: c.lesson_id,
                startsAt: c.starts_at.toISOString(),
                endsAt: c.ends_at.toISOString(),
                clashingLessonId: c.clashing_lesson_id,
                clashingClassName: c.clashing_class_name,
                clashingStartsAt: c.clashing_starts_at.toISOString(),
                clashingEndsAt: c.clashing_ends_at.toISOString(),
              })),
            },
          );
        }
        futureLessonsReassigned = await repos.classes.countFutureLessons(current.id, now);
      }
    }
    const futureLessonsRepriced = changes.tutorRate
      ? await repos.classes.countFutureLessons(current.id, now)
      : 0;

    if (changes.status && after.status === CLASS_STATUS.archived) {
      const [live, upcoming] = await Promise.all([
        repos.classes.countLiveEnrollments(current.id),
        repos.classes.countFutureLessons(current.id, now),
      ]);
      if (live > 0 || upcoming > 0) {
        block('CLASS_NOT_ARCHIVABLE', 'A class with students or upcoming lessons cannot be archived.', {
          liveEnrollments: live,
          upcomingLessons: upcoming,
        });
      }
    }

    const unprofitableWhenFull = SeatPolicy.isUnprofitableWhenFull(
      after.capacity,
      after.studentRate,
      after.tutorRate,
    );
    if (
      unprofitableWhenFull &&
      (changes.capacity || changes.studentRate || changes.tutorRate) &&
      !patch.confirmUnprofitable
    ) {
      const e = unprofitable();
      block(e.code, e.message, e.details);
    }

    return {
      next: { studentRate: after.studentRate, tutorRate: after.tutorRate, tutorId: after.tutorId },
      impact: {
        changes,
        issuedInvoicesUnchanged: await repos.classes.countInvoices(current.id),
        futureLessonsRepriced,
        futureLessonsReassigned,
        seatsTaken: current.seats_taken,
        economics: {
          revenuePerHourWhenFull: after.capacity * after.studentRate,
          tutorCostPerHour: after.tutorRate,
          breakEvenSeats: SeatPolicy.breakEvenSeats(after.studentRate, after.tutorRate),
          unprofitableWhenFull,
        },
        blockers,
      },
    };
  }
}

function unprofitable() {
  const msg = 'This class loses money even when full. Confirm to save it anyway.';
  return new ValidationError(msg, { fieldErrors: { 'body.confirmUnprofitable': [msg] } });
}

function notATutor() {
  const msg = 'Choose a tutor account.';
  return new ValidationError(msg, { fieldErrors: { 'body.tutorId': [msg] } });
}
