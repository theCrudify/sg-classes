import type { Tx } from '../../core/db/Database.js';
import { LESSON_STATUS, type PayoutStatus } from '../../core/codes.generated.js';
import { Prisma } from '../../generated/prisma/client.js';
import { likePattern, limitOffset, orderBy } from '../../core/db/listSql.js';
import { type ListQuery } from '../../core/http/listing.js';
import type { PAYOUT_SORTS } from './payout.dto.js';

export interface PayoutRow {
  id: string;
  tutor_id: string;
  tutor_name: string;
  month: Date;
  gross: bigint;
  withholding_rate_bp: number;
  withholding: bigint;
  net: bigint;
  lessons: number;
  minutes: number;
  status: PayoutStatus;
  paid_at: Date | null;
  payment_ref: string | null;
  created_at: Date;
}

export interface SlipLine {
  starts_at: Date;
  ends_at: Date;
  class_name: string;
  minutes: number;
  rate: bigint;
  amount: bigint;
}

export interface IPayoutRepository {
  /** Logbooks of the month not yet approved, plus ended lessons with no logbook at all. */
  openItems(month: Date): Promise<number>;
  /** One INSERT … SELECT grouped by tutor, ON CONFLICT (tutor_id, month) DO NOTHING. */
  generate(month: Date, rateBp: number, by: string): Promise<number>;
  list(filter: { month?: Date; tutorId?: string }): Promise<PayoutRow[]>;
  search(
    filter: { month?: Date; tutorId?: string },
    q: ListQuery<(typeof PAYOUT_SORTS)[number]>,
  ): Promise<(PayoutRow & { total_count: number })[]>;
  find(id: string, filter?: { tutorId?: string }): Promise<PayoutRow | null>;
  lock(id: string): Promise<PayoutRow | null>;
  markPaid(id: string, status: PayoutStatus, by: string, reference: string, at: Date): Promise<void>;
  lines(tutorId: string, month: Date): Promise<SlipLine[]>;
}

const SELECT = `
  select p.id, p.tutor_id, t.full_name as tutor_name, p.month, p.gross, p.withholding_rate_bp, p.withholding, p.net,
         p.lessons, p.minutes, p.status, p.paid_at, p.payment_ref, p.created_at
  from app.tutor_payouts p join app.profiles t on t.id = p.tutor_id`;

export class PayoutRepository implements IPayoutRepository {
  constructor(private readonly db: Tx) {}

  async openItems(month: Date): Promise<number> {
    const [row] = await this.db.$queryRaw<{ n: number }[]>`
      select (
        (select count(*) from app.logbooks b join app.logbook_statuses s on s.code = b.status
         where b.month = ${month}::date and not s.is_final)
        + (select count(*) from app.lessons l
           where l.month = ${month}::date and l.status = ${LESSON_STATUS.scheduled} and l.ends_at <= now()
             and not exists (select 1 from app.logbooks b where b.class_id = l.class_id and b.month = l.month))
      )::int as n`;
    return row?.n ?? 0;
  }

  generate(month: Date, rateBp: number, by: string): Promise<number> {
    return this.db.$executeRaw`
      insert into app.tutor_payouts (tutor_id, month, gross, withholding_rate_bp, withholding, net, lessons, minutes, created_by)
      select te.tutor_id, ${month}::date, sum(te.amount), ${rateBp}::int,
             round(sum(te.amount) * ${rateBp}::int / 10000.0),
             sum(te.amount) - round(sum(te.amount) * ${rateBp}::int / 10000.0),
             count(*), sum(te.minutes), ${by}::uuid
      from app.tutor_earnings te join app.lessons l on l.id = te.lesson_id
      where l.month = ${month}::date
      group by te.tutor_id
      on conflict (tutor_id, month) do nothing`;
  }

  list(filter: { month?: Date; tutorId?: string }): Promise<PayoutRow[]> {
    return this.db.$queryRawUnsafe<PayoutRow[]>(
      `${SELECT} where ($1::date is null or p.month = $1::date) and ($2::uuid is null or p.tutor_id = $2::uuid)
       order by p.month desc, t.full_name limit 100`,
      filter.month ?? null,
      filter.tutorId ?? null,
    );
  }

  search(filter: { month?: Date; tutorId?: string }, q: ListQuery<(typeof PAYOUT_SORTS)[number]>) {
    const like = likePattern(q.q);
    const sorts = {
      month: Prisma.sql`p.month`,
      tutor: Prisma.sql`lower(t.full_name)`,
      lessons: Prisma.sql`p.lessons`,
      gross: Prisma.sql`p.gross`,
      withholding: Prisma.sql`p.withholding`,
      net: Prisma.sql`p.net`,
      status: Prisma.sql`s.sort_order`,
    };
    const month = filter.month ?? null;
    const tutorId = filter.tutorId ?? null;
    return this.db.$queryRaw<(PayoutRow & { total_count: number })[]>`
      select p.id, p.tutor_id, t.full_name as tutor_name, p.month, p.gross, p.withholding_rate_bp, p.withholding,
             p.net, p.lessons, p.minutes, p.status, p.paid_at, p.payment_ref, p.created_at,
             count(*) over()::int as total_count
      from app.tutor_payouts p
      join app.profiles t on t.id = p.tutor_id
      join app.payout_statuses s on s.code = p.status
      where (${month}::date is null or p.month = ${month}::date)
        and (${tutorId}::uuid is null or p.tutor_id = ${tutorId}::uuid)
        and (${like}::text is null or t.full_name ilike ${like} or to_char(p.month, 'YYYY-MM') ilike ${like}
             or p.payment_ref ilike ${like} or s.label_en ilike ${like} or s.label_id ilike ${like})
      ${orderBy(sorts, q, Prisma.sql`p.id`)}
      ${limitOffset(q)}`;
  }

  async find(id: string, filter: { tutorId?: string } = {}) {
    const rows = await this.db.$queryRawUnsafe<PayoutRow[]>(
      `${SELECT} where p.id = $1::uuid and ($2::uuid is null or p.tutor_id = $2::uuid)`,
      id,
      filter.tutorId ?? null,
    );
    return rows[0] ?? null;
  }

  async lock(id: string) {
    const rows = await this.db.$queryRaw<
      { id: string }[]
    >`select id from app.tutor_payouts where id = ${id}::uuid for update`;
    return rows[0] ? this.find(id) : null;
  }

  async markPaid(id: string, status: PayoutStatus, by: string, reference: string, at: Date) {
    await this.db.tutor_payouts.update({
      where: { id },
      data: { status, paid_by: by, payment_ref: reference, paid_at: at },
    });
  }

  lines(tutorId: string, month: Date): Promise<SlipLine[]> {
    return this.db.$queryRaw<SlipLine[]>`
      select l.starts_at, l.ends_at, c.name as class_name, te.minutes, te.rate, te.amount
      from app.tutor_earnings te
      join app.lessons l on l.id = te.lesson_id
      join app.classes c on c.id = te.class_id
      where te.tutor_id = ${tutorId}::uuid and l.month = ${month}::date
      order by l.starts_at`;
  }
}
