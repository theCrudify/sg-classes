import type { Tx } from '../../core/db/Database.js';
import { LEDGER_KIND, LOGBOOK_STATUS } from '../../core/codes.generated.js';

export interface ProfitRow {
  class_id: string;
  class_name: string;
  status: string;
  capacity: number;
  seats_taken: number;
  student_rate: bigint;
  tutor_rate: bigint;
  revenue: bigint;
  tutor_cost: bigint;
  consumed_minutes: number;
  consumed_value: bigint;
}

export interface DashboardCounts {
  unpaid_count: number;
  unpaid_total: bigint;
  claims_to_verify: number;
  logbooks_awaiting: number;
}

export interface LowBalanceRow {
  student_id: string;
  student_name: string;
  class_id: string;
  class_name: string;
  balance_minutes: number;
}

export interface IReportRepository {
  profitability(): Promise<ProfitRow[]>;
  counts(): Promise<DashboardCounts>;
  lowBalances(thresholdMinutes: number, take: number): Promise<LowBalanceRow[]>;
}

export class ReportRepository implements IReportRepository {
  constructor(private readonly db: Tx) {}

  /**
   * One grouped query for every class (I3). Revenue = paid invoices; tutor cost = approved
   * earnings; consumed value = hours debited × package rate, so prepaid hours are not profit.
   */
  profitability(): Promise<ProfitRow[]> {
    return this.db.$queryRaw<ProfitRow[]>`
      with paid as (
        select i.class_id, sum(i.amount) as revenue
        from app.invoices i join app.invoice_statuses s on s.code = i.status
        where s.is_paid group by i.class_id
      ), refunded as (
        select e.class_id, sum(f.amount) as refunds
        from app.refunds f join app.enrollments e on e.id = f.enrollment_id
        group by e.class_id
      ), cost as (
        select class_id, sum(amount) as tutor_cost from app.tutor_earnings group by class_id
      ), consumed as (
        select e.class_id, sum(-h.delta_minutes) as minutes,
               sum(round(-h.delta_minutes * h.rate_snapshot / 60.0)) as value
        from app.hour_ledger h join app.enrollments e on e.id = h.enrollment_id
        where h.kind in (${LEDGER_KIND.lesson}, ${LEDGER_KIND.lesson_reversal})
        group by e.class_id
      ), seats as (
        select class_id, count(*) as taken from app.enrollments
        where is_live and app.holds_seat(status, seat_held_until) group by class_id
      )
      select c.id as class_id, c.name as class_name, c.status, c.capacity,
             coalesce(seats.taken, 0)::int as seats_taken, r.student_rate, r.tutor_rate,
             (coalesce(paid.revenue, 0) - coalesce(refunded.refunds, 0))::bigint as revenue, coalesce(cost.tutor_cost, 0)::bigint as tutor_cost,
             coalesce(consumed.minutes, 0)::int as consumed_minutes, coalesce(consumed.value, 0)::bigint as consumed_value
      from app.classes c
      join app.class_rates r on r.class_id = c.id
      left join paid on paid.class_id = c.id
      left join refunded on refunded.class_id = c.id
      left join cost on cost.class_id = c.id
      left join consumed on consumed.class_id = c.id
      left join seats on seats.class_id = c.id
      order by c.created_at desc
      limit 100`;
  }

  async counts(): Promise<DashboardCounts> {
    const [row] = await this.db.$queryRaw<DashboardCounts[]>`
      select (select count(*) from app.invoices where is_open)::int as unpaid_count,
             (select coalesce(sum(amount), 0) from app.invoices where is_open)::bigint as unpaid_total,
             (select count(*) from app.invoices where is_open and claimed_at is not null)::int as claims_to_verify,
             (select count(*) from app.logbooks where status = ${LOGBOOK_STATUS.submitted})::int as logbooks_awaiting`;
    return row!;
  }

  lowBalances(thresholdMinutes: number, take: number): Promise<LowBalanceRow[]> {
    return this.db.$queryRaw<LowBalanceRow[]>`
      select e.student_id, p.full_name as student_name, e.class_id, c.name as class_name, b.balance::int as balance_minutes
      from app.enrollments e
      join app.enrollment_statuses s on s.code = e.status
      join app.profiles p on p.id = e.student_id
      join app.classes c on c.id = e.class_id
      cross join lateral (select coalesce(sum(h.delta_minutes), 0) as balance from app.hour_ledger h where h.enrollment_id = e.id) b
      where s.grants_access and b.balance < ${thresholdMinutes}
      order by b.balance, p.full_name
      limit ${take}`;
  }
}
