import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { AppError, NotFoundError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { decodeCursor, toPage, type Page } from '../../core/http/pagination.js';
import type { Clock } from '../../lib/clock.js';
import { LEDGER_KIND } from '../../core/codes.generated.js';
import type { IAuditRepository } from '../audit/audit.repository.js';
import type { IEnrollmentRepository } from '../enrollments/enrollment.repository.js';
import type { IBalanceRestorer } from '../lessons/lesson.service.js';
import type { ILedgerRepository } from './ledger.repository.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { SettlementService } from './settlement.service.js';
import type { LedgerEntryDto, ListStudentsDto, StudentDetailDto, StudentSummaryDto } from './ledger.dto.js';
import { toLedgerEntryDto, toStudentSummaryDto } from './ledger.mapper.js';

export interface LedgerRepos {
  ledger: ILedgerRepository;
  enrollments: IEnrollmentRepository;
  audit?: IAuditRepository;
}

/** Hours left per student: the admin's first pain point, answered from the ledger. */
export class LedgerService implements IBalanceRestorer {
  constructor(
    private readonly uow: IUnitOfWork<LedgerRepos>,
    private readonly settlement: SettlementService,
    private readonly clock: Clock,
    private readonly settings: Pick<SettingsService, 'int'>,
  ) {}

  async students(q: ListStudentsDto['query']): Promise<Page<StudentSummaryDto>> {
    await this.settlement.settleDue();
    return this.uow.read(async ({ ledger }) =>
      toPage(await ledger.listStudents(decodeCursor(q.cursor), q.limit + 1), q.limit, toStudentSummaryDto),
    );
  }

  async student(id: string): Promise<StudentDetailDto> {
    await this.settlement.settleDue();
    return this.uow.read(async ({ ledger }) => {
      const [row] = await ledger.listStudents(undefined, 1, id);
      if (!row) throw new NotFoundError('Student not found.');
      const entries = await ledger.listForStudent(id, 100);
      return {
        ...toStudentSummaryDto(row),
        ledger: entries.map((e) => ({
          ...toLedgerEntryDto(e),
          className: e.class_name,
          enrollmentId: e.enrollment_id,
        })),
      };
    });
  }

  /** A student's own ledger for one paid class. */
  async classLedger(
    student: AuthUser,
    classId: string,
    q: { limit: number; cursor?: string },
  ): Promise<Page<LedgerEntryDto>> {
    await this.settlement.settleDue();
    return this.uow.read(async ({ ledger, enrollments }) => {
      const [access] = await enrollments.listAccessible(student.id, this.clock.now(), classId);
      if (!access) throw new NotFoundError('Class not found.');
      return toPage(
        await ledger.list(access.enrollment_id, decodeCursor(q.cursor), q.limit + 1),
        q.limit,
        toLedgerEntryDto,
      );
    });
  }

  /**
   * D10: a signed hour adjustment with a reason; a ledger row like any other, audit-logged.
   * It corrects one lesson at most, so it is capped at the longest allowed lesson; larger
   * changes go through a refund or a new invoice.
   */
  async adjust(
    admin: AuthUser,
    enrollmentId: string,
    minutes: number,
    reason: string,
  ): Promise<LedgerEntryDto[]> {
    const max = await this.settings.int('lesson_max_minutes');
    if (Math.abs(minutes) > max) {
      throw new AppError('ADJUSTMENT_TOO_LARGE', `An adjustment is at most ${max / 60} hours, one lesson.`, {
        maxMinutes: max,
      });
    }
    await this.uow.run(async ({ ledger, enrollments, audit }) => {
      const enrollment = await enrollments.lock(enrollmentId);
      if (!enrollment) throw new NotFoundError('Enrollment not found.');
      // The non-negative trigger refuses a deduction larger than the balance.
      await ledger.insert({
        enrollmentId,
        kind: LEDGER_KIND.adjustment,
        deltaMinutes: minutes,
        rateSnapshot: 0n,
        note: reason,
        createdBy: admin.id,
      });
      if (minutes > 0) await ledger.reactivateRestored();
      await audit?.record({
        actorId: admin.id,
        action: 'ledger.adjust',
        entity: 'enrollment',
        entityId: enrollmentId,
        after: { minutes },
        reason,
      });
    });
    return this.uow.read(async ({ ledger }) =>
      (await ledger.list(enrollmentId, undefined, 5)).map(toLedgerEntryDto),
    );
  }

  async restoreExhausted(): Promise<void> {
    await this.uow.run(({ ledger }) => ledger.reactivateRestored());
  }
}
