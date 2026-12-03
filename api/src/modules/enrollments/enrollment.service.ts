import { INVOICE_KIND, INVOICE_STATUS, NOTIFICATION_KIND } from '../../core/codes.generated.js';
import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { ConflictError, NotFoundError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import type { Clock } from '../../lib/clock.js';
import type { IAttendanceRepository } from '../attendance/attendance.repository.js';
import type { IAuditRepository } from '../audit/audit.repository.js';
import type { IClassRepository } from '../classes/class.repository.js';
import type { IInvoiceRepository } from '../invoices/invoice.repository.js';
import { toStudentInvoiceDto } from '../invoices/invoice.mapper.js';
import type { StudentInvoiceDto } from '../invoices/invoice.dto.js';
import type { SettlementService } from '../ledger/settlement.service.js';
import type { ILessonRepository } from '../lessons/lesson.repository.js';
import { toLessonDto } from '../lessons/lesson.mapper.js';
import type { IPackageRepository } from '../packages/package.repository.js';
import { toPackageDto } from '../packages/package.mapper.js';
import { PackageService } from '../packages/package.service.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { NotificationService } from '../notifications/notification.service.js';
import { outbox } from '../notifications/notifier.js';
import { rp, wib } from '../notifications/format.js';

import type { IEnrollmentRepository, StudentClassRow } from './enrollment.repository.js';
import type { EnrollResponseDto, StudentClassDetailDto, StudentClassDto } from './enrollment.dto.js';
import { toEnrollmentDto, toStudentClassDto } from './enrollment.mapper.js';

export interface EnrollmentRepos {
  classes: IClassRepository;
  enrollments: IEnrollmentRepository;
  invoices: IInvoiceRepository;
  lessons: ILessonRepository;
  packages: IPackageRepository;
  attendance: IAttendanceRepository;
  audit: IAuditRepository;
}

export class EnrollmentService {
  notifier: NotificationService | undefined;

  constructor(
    private readonly uow: IUnitOfWork<EnrollmentRepos>,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
    private readonly settlement?: SettlementService,
  ) {}

  /** Paid classes only, each with hours left, next lesson, any invoice due and the packages offered (A3.5). */
  async myClasses(student: AuthUser): Promise<StudentClassDto[]> {
    await this.settlement?.settleDue();
    const low = await this.settings.int('low_balance_minutes');
    return this.uow.read(async ({ enrollments, packages }) => {
      const rows = await enrollments.listAccessible(student.id, this.clock.now());
      return this.withPackages(rows, low, packages);
    });
  }

  /** Lessons and balance for a paid class; upcoming lessons stay hidden while out of hours (D3). */
  async myClass(student: AuthUser, classId: string): Promise<StudentClassDetailDto> {
    await this.settlement?.settleDue();
    const low = await this.settings.int('low_balance_minutes');
    const now = this.clock.now();
    return this.uow.read(async ({ enrollments, lessons, packages, attendance }) => {
      const [row] = await enrollments.listAccessible(student.id, now, classId);
      if (!row) throw new NotFoundError('Class not found.');
      const list = await lessons.list(
        { classId, startsBefore: row.debits_hours ? undefined : now },
        undefined,
        100,
      );
      const marks = await attendance.forEnrollment(row.enrollment_id);
      const [card] = await this.withPackages([row], low, packages);
      return {
        ...card!,
        lessons: list.map((l) => ({ ...toLessonDto(l), attended: marks.get(l.id) ?? null })),
      };
    });
  }

  /**
   * B5.1. Pre-checks give friendly answers; the unique index and the capacity trigger still
   * refuse a request that loses a race, with the same error codes.
   */
  async enroll(student: AuthUser, classId: string, packageId?: string): Promise<EnrollResponseDto> {
    const holdHours = await this.settings.int('invoice_hold_hours');
    const now = this.clock.now();
    const seatHeldUntil = new Date(now.getTime() + holdHours * 3_600_000);

    const result = await this.uow.run(async (repos) => {
      const { classes, enrollments, invoices, packages, audit } = repos;
      await enrollments.expireUnpaidHolds(now);
      const cls = await classes.lock(classId);
      if (!cls || !cls.accepts_enrollment) throw new NotFoundError('Class not found.');
      const hours = PackageService.resolve(
        await packages.listForClass(classId, true),
        packageId,
        cls.package_hours,
      );
      if (await enrollments.findLive(classId, student.id)) {
        throw new ConflictError('DUPLICATE_ENROLLMENT', 'You are already enrolled in this class.');
      }
      if ((await classes.seatsTaken(classId)) >= cls.capacity) {
        throw new ConflictError('CAPACITY_FULL', 'This class is full.');
      }

      const enrollment = await enrollments.insertPending(classId, student.id, seatHeldUntil);
      const invoice = await invoices.insert({
        enrollmentId: enrollment.id,
        studentId: student.id,
        classId,
        kind: INVOICE_KIND.initial,
        hours,
        rate: cls.student_rate,
        dueAt: seatHeldUntil,
      });
      await audit.record({
        actorId: student.id,
        action: 'enrollment.create',
        entity: 'enrollment',
        entityId: enrollment.id,
        after: { classId, invoice: invoice.number, amount: invoice.amount, hours },
      });
      await this.notifier?.queue(outbox(repos), NOTIFICATION_KIND.invoice_issued, [student.id], {
        number: invoice.number,
        className: cls.name,
        amount: rp(invoice.amount),
        dueAt: wib(invoice.due_at),
      });
      return { enrollment: toEnrollmentDto(enrollment), invoice: toStudentInvoiceDto(invoice) };
    });
    this.notifier?.flush();
    return result;
  }

  /**
   * I1: a top-up for the chosen package at today's price. An unclaimed automatic top-up is
   * replaced by the chosen one; a claimed or initial open invoice must be settled first.
   */
  async topUp(student: AuthUser, enrollmentId: string, packageId: string): Promise<StudentInvoiceDto> {
    const now = this.clock.now();
    const holdDays = await this.settings.int('exhausted_hold_days');
    const result = await this.uow.run(async (repos) => {
      const { enrollments, invoices, packages, classes, audit } = repos;
      const enrollment = await enrollments.lock(enrollmentId);
      if (!enrollment || enrollment.student_id !== student.id)
        throw new NotFoundError('Enrollment not found.');
      const [access] = await enrollments.listAccessible(student.id, now, enrollment.class_id);
      if (!access) throw new NotFoundError('Enrollment not found.');
      const cls = await classes.findById(enrollment.class_id);
      if (!cls) throw new NotFoundError('Class not found.');
      const hours = PackageService.resolve(
        await packages.listForClass(cls.id, true),
        packageId,
        cls.package_hours,
      );

      if (access.open_invoice) {
        const open = await invoices.lock(access.open_invoice.id);
        if (!open || open.kind !== INVOICE_KIND.top_up || open.claimed_at) {
          throw new ConflictError('INVOICE_NOT_UNPAID', 'Pay or settle the open invoice first.');
        }
        await invoices.update(open.id, {
          status: INVOICE_STATUS.void,
          voided_at: now,
          void_reason: 'Replaced by a chosen package',
        });
      }
      const invoice = await invoices.insert({
        enrollmentId,
        studentId: student.id,
        classId: cls.id,
        kind: INVOICE_KIND.top_up,
        hours,
        rate: cls.student_rate,
        dueAt: enrollment.seat_held_until ?? new Date(now.getTime() + holdDays * 86_400_000),
      });
      await audit.record({
        actorId: student.id,
        action: 'invoice.top_up',
        entity: 'invoice',
        entityId: invoice.id,
        after: { hours, amount: invoice.amount },
      });
      await this.notifier?.queue(outbox(repos), NOTIFICATION_KIND.invoice_issued, [student.id], {
        number: invoice.number,
        className: cls.name,
        amount: rp(invoice.amount),
        dueAt: wib(invoice.due_at),
      });
      return toStudentInvoiceDto(invoice);
    });
    this.notifier?.flush();
    return result;
  }

  /** One query for the packages of every card. */
  private async withPackages(
    rows: StudentClassRow[],
    low: number,
    packages: IPackageRepository,
  ): Promise<StudentClassDto[]> {
    const offered = await packages.listForClasses(rows.map((r) => r.class_id));
    return rows.map((r) => ({
      ...toStudentClassDto(r, low),
      packages: offered.filter((p) => p.class_id === r.class_id).map((p) => toPackageDto(p, r.student_rate)),
    }));
  }
}
