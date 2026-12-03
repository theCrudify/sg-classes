import { INVOICE_KIND } from '../../core/codes.generated.js';
import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { ConflictError, NotFoundError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import type { Clock } from '../../lib/clock.js';
import type { IAuditRepository } from '../audit/audit.repository.js';
import type { IClassRepository } from '../classes/class.repository.js';
import type { IInvoiceRepository } from '../invoices/invoice.repository.js';
import { toStudentInvoiceDto } from '../invoices/invoice.mapper.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { IEnrollmentRepository } from './enrollment.repository.js';
import type { EnrollResponseDto } from './enrollment.dto.js';
import { toEnrollmentDto } from './enrollment.mapper.js';

export interface EnrollmentRepos {
  classes: IClassRepository;
  enrollments: IEnrollmentRepository;
  invoices: IInvoiceRepository;
  audit: IAuditRepository;
}

export class EnrollmentService {
  constructor(
    private readonly uow: IUnitOfWork<EnrollmentRepos>,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /**
   * B5.1. Pre-checks give friendly answers; the unique index and the capacity trigger still
   * refuse a request that loses a race, with the same error codes.
   */
  async enroll(student: AuthUser, classId: string): Promise<EnrollResponseDto> {
    const holdHours = await this.settings.int('invoice_hold_hours');
    const now = this.clock.now();
    const seatHeldUntil = new Date(now.getTime() + holdHours * 3_600_000);

    return this.uow.run(async ({ classes, enrollments, invoices, audit }) => {
      await enrollments.expireUnpaidHolds(now);
      const cls = await classes.lock(classId);
      if (!cls || !cls.accepts_enrollment) throw new NotFoundError('Class not found.');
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
        hours: cls.package_hours,
        rate: cls.student_rate,
        dueAt: seatHeldUntil,
      });
      await audit.record({
        actorId: student.id,
        action: 'enrollment.create',
        entity: 'enrollment',
        entityId: enrollment.id,
        after: { classId, invoice: invoice.number, amount: invoice.amount },
      });
      return { enrollment: toEnrollmentDto(enrollment), invoice: toStudentInvoiceDto(invoice) };
    });
  }
}
