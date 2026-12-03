import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { WibMonth } from '../../domain/WibMonth.js';
import type { Clock } from '../../lib/clock.js';
import type { IEarningsRepository, NewEarning } from './earnings.repository.js';
import {
  EARNING_STATUS,
  type EarningsPreviewDto,
  type EarningsStatementDto,
  type TutorEarningsReportDto,
} from './earnings.dto.js';
import { toEarningLine, toStatementLine, toTutorReportRow } from './earnings.mapper.js';

export class EarningsService {
  constructor(
    private readonly uow: IUnitOfWork<{ earnings: IEarningsRepository }>,
    private readonly clock: Clock,
  ) {}

  /**
   * B5.7: the one function behind both the preview and approval, so what the admin
   * previews is exactly what approving posts.
   */
  async previewLines(
    logbookId: string,
    repos?: { earnings: IEarningsRepository },
  ): Promise<EarningsPreviewDto> {
    const rows = repos
      ? await repos.earnings.lessonsForLogbook(logbookId)
      : await this.uow.read(({ earnings }) => earnings.lessonsForLogbook(logbookId));
    return summarise(rows.map(toEarningLine));
  }

  /** Posts the preview's lines inside the approval transaction. */
  async post(
    repos: { earnings: IEarningsRepository },
    logbookId: string,
    approvedAt: Date,
  ): Promise<EarningsPreviewDto> {
    const rows = await repos.earnings.lessonsForLogbook(logbookId);
    const preview = summarise(rows.map(toEarningLine));
    const lines: NewEarning[] = preview.lines.map((l, i) => ({
      lessonId: l.lessonId,
      classId: rows[i]!.class_id,
      tutorId: l.tutorId,
      minutes: l.minutes,
      rate: BigInt(l.rate),
      amount: BigInt(l.amount),
    }));
    await repos.earnings.insert(lines, logbookId, approvedAt);
    return preview;
  }

  /** I2: what a tutor will be paid, per lesson and in total. */
  async statement(tutor: AuthUser, monthKey?: string): Promise<EarningsStatementDto> {
    const now = this.clock.now();
    const month = monthKey ? WibMonth.parse(monthKey) : WibMonth.of(now);
    return this.uow.read(async ({ earnings }) => {
      const [rows, totals] = await Promise.all([
        earnings.statement(tutor.id, month.dateKey),
        earnings.totals(tutor.id, month.dateKey),
      ]);
      const lines = rows.map((r) => toStatementLine(r, now));
      return {
        month: month.key,
        lines,
        monthApproved: Number(totals.month_approved),
        monthPending: lines
          .filter((l) => l.status !== EARNING_STATUS.approved)
          .reduce((s, l) => s + l.amount, 0),
        allTimeApproved: Number(totals.all_time_approved),
      };
    });
  }

  async byTutor(monthKey?: string): Promise<TutorEarningsReportDto> {
    const month = monthKey ? WibMonth.parse(monthKey) : WibMonth.of(this.clock.now());
    const items = (await this.uow.read(({ earnings }) => earnings.byTutor(month.dateKey))).map(
      toTutorReportRow,
    );
    return { month: month.key, items, total: items.reduce((s, i) => s + i.amount, 0) };
  }
}

function summarise(lines: EarningsPreviewDto['lines']): EarningsPreviewDto {
  return { lines, total: lines.reduce((sum, l) => sum + l.amount, 0) };
}
