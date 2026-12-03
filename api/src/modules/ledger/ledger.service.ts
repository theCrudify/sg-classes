import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { NotFoundError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { decodeCursor, toPage, type Page } from '../../core/http/pagination.js';
import type { Clock } from '../../lib/clock.js';
import type { IEnrollmentRepository } from '../enrollments/enrollment.repository.js';
import type { IBalanceRestorer } from '../lessons/lesson.service.js';
import type { ILedgerRepository } from './ledger.repository.js';
import type { SettlementService } from './settlement.service.js';
import type { LedgerEntryDto, ListStudentsDto, StudentDetailDto, StudentSummaryDto } from './ledger.dto.js';
import { toLedgerEntryDto, toStudentSummaryDto } from './ledger.mapper.js';

export interface LedgerRepos {
  ledger: ILedgerRepository;
  enrollments: IEnrollmentRepository;
}

/** Hours left per student: the admin's first pain point, answered from the ledger. */
export class LedgerService implements IBalanceRestorer {
  constructor(
    private readonly uow: IUnitOfWork<LedgerRepos>,
    private readonly settlement: SettlementService,
    private readonly clock: Clock,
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

  async restoreExhausted(): Promise<void> {
    await this.uow.run(({ ledger }) => ledger.reactivateRestored());
  }
}
