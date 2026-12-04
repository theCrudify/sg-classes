import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { WibMonth } from '../../domain/WibMonth.js';
import type { Clock } from '../../lib/clock.js';
import type { IEarningsRepository, NewEarning } from './earnings.repository.js';
import {
  EARNING_STATUS,
  type EarningsPreviewDto,
  type EarningsStatementDto,
  type StatementLineDto,
  type StatementLinesDto,
  type TutorEarningsDto,
  type TutorEarningsReportDto,
} from './earnings.dto.js';
import { listInMemory, type List } from '../../core/http/listing.js';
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

  /** I2: what a tutor will be paid this month, summed over every lesson. */
  async statement(tutor: AuthUser, monthKey?: string): Promise<EarningsStatementDto> {
    const month = this.month(monthKey);
    return this.uow.read(async ({ earnings }) => {
      const [lines, totals] = await Promise.all([
        this.monthLines(earnings, tutor, month),
        earnings.totals(tutor.id, month.dateKey),
      ]);
      const of = (...statuses: StatementLineDto['status'][]) =>
        lines.filter((l) => statuses.includes(l.status));
      const amount = (ls: StatementLineDto[]) => ls.reduce((s, l) => s + l.amount, 0);
      const upcoming = of(EARNING_STATUS.upcoming);
      return {
        month: month.key,
        monthApproved: Number(totals.month_approved),
        monthPending: amount(lines.filter((l) => l.status !== EARNING_STATUS.approved)),
        monthUpcoming: amount(upcoming),
        upcomingLessons: upcoming.length,
        monthTaughtPending: amount(of(EARNING_STATUS.awaiting_entry, EARNING_STATUS.awaiting_approval)),
        awaitingEntryLessons: of(EARNING_STATUS.awaiting_entry).length,
        allTimeApproved: Number(totals.all_time_approved),
      };
    });
  }

  /** I2: the month's lessons, one page at a time. */
  async lines(tutor: AuthUser, query: StatementLinesDto['query']): Promise<List<StatementLineDto>> {
    const month = this.month(query.month);
    const lines = await this.uow.read(({ earnings }) => this.monthLines(earnings, tutor, month));
    const order = Object.values(EARNING_STATUS);
    return listInMemory(lines, query, {
      text: (l) => [l.className],
      sort: {
        startsAt: (l) => l.startsAt,
        className: (l) => l.className,
        minutes: (l) => l.minutes,
        amount: (l) => l.amount,
        status: (l) => order.indexOf(l.status),
      },
    });
  }

  async byTutor(query: TutorEarningsDto['query']): Promise<TutorEarningsReportDto> {
    const month = this.month(query.month);
    const items = (await this.uow.read(({ earnings }) => earnings.byTutor(month.dateKey))).map(
      toTutorReportRow,
    );
    return {
      month: month.key,
      ...listInMemory(items, query, {
        text: (i) => [i.tutorName],
        sort: {
          tutorName: (i) => i.tutorName,
          lessons: (i) => i.lessons,
          minutes: (i) => i.minutes,
          amount: (i) => i.amount,
        },
      }),
      totalAmount: items.reduce((s, i) => s + i.amount, 0),
    };
  }

  private month(key?: string): WibMonth {
    return key ? WibMonth.parse(key) : WibMonth.of(this.clock.now());
  }

  private async monthLines(earnings: IEarningsRepository, tutor: AuthUser, month: WibMonth) {
    const now = this.clock.now();
    return (await earnings.statement(tutor.id, month.dateKey)).map((r) => toStatementLine(r, now));
  }
}

function summarise(lines: EarningsPreviewDto['lines']): EarningsPreviewDto {
  return { lines, total: lines.reduce((sum, l) => sum + l.amount, 0) };
}
