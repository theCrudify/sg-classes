import type { Tx } from '../../core/db/Database.js';

export interface EarningLineRow {
  lesson_id: string;
  class_id: string;
  starts_at: Date;
  ends_at: Date;
  tutor_id: string;
  tutor_name: string;
  rate: bigint;
}

export interface StatementRow {
  lesson_id: string;
  class_name: string;
  starts_at: Date;
  ends_at: Date;
  rate: bigint;
  has_entry: boolean;
  earned: bigint | null;
}

export interface TutorTotalsRow {
  month_approved: bigint;
  all_time_approved: bigint;
}

export interface TutorReportRow {
  tutor_id: string;
  tutor_name: string;
  lessons: number;
  minutes: number;
  amount: bigint;
}

export interface NewEarning {
  lessonId: string;
  classId: string;
  tutorId: string;
  minutes: number;
  rate: bigint;
  amount: bigint;
}

export interface IEarningsRepository {
  /** Every active, ended lesson of the logbook's class and month, with who taught it at what rate. */
  lessonsForLogbook(logbookId: string): Promise<EarningLineRow[]>;
  /** One INSERT … ON CONFLICT (lesson_id) DO NOTHING: approving again never adds earnings. */
  insert(lines: NewEarning[], logbookId: string, approvedAt: Date): Promise<number>;
  statement(tutorId: string, month: Date): Promise<StatementRow[]>;
  totals(tutorId: string, month: Date): Promise<TutorTotalsRow>;
  byTutor(month: Date): Promise<TutorReportRow[]>;
}

export class EarningsRepository implements IEarningsRepository {
  constructor(private readonly db: Tx) {}

  lessonsForLogbook(logbookId: string): Promise<EarningLineRow[]> {
    return this.db.$queryRaw<EarningLineRow[]>`
      select l.id as lesson_id, l.class_id, l.starts_at, l.ends_at, l.tutor_id, t.full_name as tutor_name,
             l.tutor_rate_snapshot as rate
      from app.logbooks b
      join app.lessons l on l.class_id = b.class_id and l.month = b.month and l.is_active and l.ends_at <= now()
      join app.profiles t on t.id = l.tutor_id
      where b.id = ${logbookId}::uuid
      order by l.starts_at`;
  }

  async insert(lines: NewEarning[], logbookId: string, approvedAt: Date): Promise<number> {
    const { count } = await this.db.tutor_earnings.createMany({
      data: lines.map((l) => ({
        lesson_id: l.lessonId,
        logbook_id: logbookId,
        tutor_id: l.tutorId,
        class_id: l.classId,
        minutes: l.minutes,
        rate: l.rate,
        amount: l.amount,
        approved_at: approvedAt,
      })),
      skipDuplicates: true,
    });
    return count;
  }

  /** A tutor's own lessons in a month, each with entry and earning status, in one query. */
  statement(tutorId: string, month: Date): Promise<StatementRow[]> {
    return this.db.$queryRaw<StatementRow[]>`
      select l.id as lesson_id, c.name as class_name, l.starts_at, l.ends_at, l.tutor_rate_snapshot as rate,
             exists (select 1 from app.logbook_entries e where e.lesson_id = l.id) as has_entry,
             te.amount as earned
      from app.lessons l
      join app.classes c on c.id = l.class_id
      left join app.tutor_earnings te on te.lesson_id = l.id
      where l.tutor_id = ${tutorId}::uuid and l.month = ${month}::date and (l.is_active or te.id is not null)
      order by l.starts_at`;
  }

  async totals(tutorId: string, month: Date): Promise<TutorTotalsRow> {
    const [row] = await this.db.$queryRaw<TutorTotalsRow[]>`
      select coalesce(sum(te.amount) filter (where l.month = ${month}::date), 0)::bigint as month_approved,
             coalesce(sum(te.amount), 0)::bigint as all_time_approved
      from app.tutor_earnings te join app.lessons l on l.id = te.lesson_id
      where te.tutor_id = ${tutorId}::uuid`;
    return row ?? { month_approved: 0n, all_time_approved: 0n };
  }

  byTutor(month: Date): Promise<TutorReportRow[]> {
    return this.db.$queryRaw<TutorReportRow[]>`
      select te.tutor_id, p.full_name as tutor_name, count(*)::int as lessons, sum(te.minutes)::int as minutes,
             sum(te.amount)::bigint as amount
      from app.tutor_earnings te
      join app.lessons l on l.id = te.lesson_id
      join app.profiles p on p.id = te.tutor_id
      where l.month = ${month}::date
      group by te.tutor_id, p.full_name
      order by p.full_name`;
  }
}
