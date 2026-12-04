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
  tutor_cost_accrued: bigint;
  consumed_minutes: number;
  consumed_value: bigint;
  overhead: bigint;
}

export interface ForecastRow {
  class_id: string;
  class_name: string;
  lessons: number;
  minutes: number;
  tutor_cost: bigint;
  revenue: bigint;
}

export interface TrendRow {
  month: Date;
  class_id: string;
  class_name: string;
  revenue: bigint;
  tutor_cost: bigint;
  overhead: bigint;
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
  forecast(month: Date): Promise<ForecastRow[]>;
  openInvoicesTotal(): Promise<bigint>;
  trends(from: Date, to: Date): Promise<TrendRow[]>;
}

export class ReportRepository implements IReportRepository {
  constructor(private readonly db: Tx) {}

  /**
   * One grouped query for every class (I3). Revenue = paid invoices; tutor cost = approved
   * earnings; consumed value = hours debited × package rate, so prepaid hours are not profit.
   */
  profitability(): Promise<ProfitRow[]> {
    return this.db.$queryRaw<ProfitRow[]>`
      with
      taught as (
        select l.class_id, l.month, sum(extract(epoch from l.ends_at - l.starts_at) / 60) as minutes
        from app.lessons l where l.is_active and l.ends_at <= now()
        group by l.class_id, l.month
      ), month_total as (
        select month, sum(minutes) as total from taught group by month
      ), shared as (
        select month, sum(amount) as amount from app.class_costs where class_id is null group by month
      ), allocated as (
        -- Shared overhead follows hours taught that month (I3).
        select t.class_id, t.month, round(s.amount * t.minutes / nullif(mt.total, 0)) as amount
        from taught t join month_total mt using (month) join shared s using (month)
      ), direct as (
        select class_id, month, sum(amount) as amount from app.class_costs where class_id is not null group by class_id, month
      ), overhead as (
        select class_id, sum(amount) as amount from (
          select class_id, month, amount from allocated union all select class_id, month, amount from direct
        ) x group by class_id
      ),
      paid as (
        select i.class_id, sum(i.amount) as revenue
        from app.invoices i join app.invoice_statuses s on s.code = i.status
        where s.is_paid group by i.class_id
      ), refunded as (
        select e.class_id, sum(f.amount) as refunds
        from app.refunds f join app.enrollments e on e.id = f.enrollment_id
        group by e.class_id
      ), cost as (
        select class_id, sum(amount) as tutor_cost from app.tutor_earnings group by class_id
      ), accrued as (
        -- Taught but not yet approved: the tutor will be paid for it, so margin counts it now.
        select l.class_id,
               round(sum(extract(epoch from l.ends_at - l.starts_at) / 60 * l.tutor_rate_snapshot / 60.0)) as amount
        from app.lessons l
        where l.is_active and l.ends_at <= now()
          and not exists (select 1 from app.tutor_earnings te where te.lesson_id = l.id)
        group by l.class_id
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
             coalesce(accrued.amount, 0)::bigint as tutor_cost_accrued,
             coalesce(consumed.minutes, 0)::int as consumed_minutes, coalesce(consumed.value, 0)::bigint as consumed_value,
             coalesce(overhead.amount, 0)::bigint as overhead
      from app.classes c
      join app.class_rates r on r.class_id = c.id
      left join paid on paid.class_id = c.id
      left join refunded on refunded.class_id = c.id
      left join cost on cost.class_id = c.id
      left join accrued on accrued.class_id = c.id
      left join consumed on consumed.class_id = c.id
      left join seats on seats.class_id = c.id
      left join overhead on overhead.class_id = c.id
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

  /**
   * Next month from what is already scheduled: tutor cost at each lesson's snapshot rate;
   * revenue = lesson hours × each active student's latest package rate (I3).
   */
  forecast(month: Date): Promise<ForecastRow[]> {
    return this.db.$queryRaw<ForecastRow[]>`
      with lessons as (
        select l.class_id, count(*)::int as lessons,
               sum(extract(epoch from l.ends_at - l.starts_at) / 60)::int as minutes,
               round(sum(extract(epoch from l.ends_at - l.starts_at) / 60 * l.tutor_rate_snapshot / 60.0))::bigint as tutor_cost
        from app.lessons l where l.is_active and l.month = ${month}::date
        group by l.class_id
      ), rates as (
        select e.class_id, sum((
          select i.rate_snapshot from app.invoices i join app.invoice_statuses s on s.code = i.status
          where i.enrollment_id = e.id and s.is_paid order by i.paid_at desc limit 1)) as rate_sum
        from app.enrollments e join app.enrollment_statuses s on s.code = e.status
        where s.debits_hours group by e.class_id
      )
      select c.id as class_id, c.name as class_name, l.lessons, l.minutes, l.tutor_cost,
             round(l.minutes * coalesce(r.rate_sum, 0) / 60.0)::bigint as revenue
      from lessons l join app.classes c on c.id = l.class_id left join rates r on r.class_id = l.class_id
      order by c.name`;
  }

  async openInvoicesTotal(): Promise<bigint> {
    const [row] = await this.db.$queryRaw<{ total: bigint }[]>`
      select coalesce(sum(amount), 0)::bigint as total from app.invoices where is_open`;
    return row?.total ?? 0n;
  }

  /** Per class per WIB month: revenue (paid − credit notes), tutor cost of lessons taught, overhead. One query. */
  trends(from: Date, to: Date): Promise<TrendRow[]> {
    return this.db.$queryRaw<TrendRow[]>`
      with
      taught as (
        select l.class_id, l.month, sum(extract(epoch from l.ends_at - l.starts_at) / 60) as minutes
        from app.lessons l where l.is_active and l.ends_at <= now()
        group by l.class_id, l.month
      ), month_total as (
        select month, sum(minutes) as total from taught group by month
      ), shared as (
        select month, sum(amount) as amount from app.class_costs where class_id is null group by month
      ), allocated as (
        -- Shared overhead follows hours taught that month (I3).
        select t.class_id, t.month, round(s.amount * t.minutes / nullif(mt.total, 0)) as amount
        from taught t join month_total mt using (month) join shared s using (month)
      ), direct as (
        select class_id, month, sum(amount) as amount from app.class_costs where class_id is not null group by class_id, month
      ), overhead_m as (
        select class_id, month, sum(amount) as amount from (
          select class_id, month, amount from allocated union all select class_id, month, amount from direct
        ) x group by class_id, month
      ),
      months as (
        select generate_series(${from}::date, ${to}::date, interval '1 month')::date as month
      ), paid as (
        select i.class_id, date_trunc('month', i.paid_at at time zone 'Asia/Jakarta')::date as month, sum(i.amount) as amount
        from app.invoices i join app.invoice_statuses s on s.code = i.status where s.is_paid group by 1, 2
      ), refunded as (
        select e.class_id, date_trunc('month', f.created_at at time zone 'Asia/Jakarta')::date as month, sum(f.amount) as amount
        from app.refunds f join app.enrollments e on e.id = f.enrollment_id group by 1, 2
      ), cost as (
        -- Approved earnings, plus taught lessons still awaiting approval at their snapshot rate.
        select l.class_id, l.month,
               sum(coalesce(te.amount, round(extract(epoch from l.ends_at - l.starts_at) / 60 * l.tutor_rate_snapshot / 60.0))) as amount
        from app.lessons l left join app.tutor_earnings te on te.lesson_id = l.id
        where te.lesson_id is not null or (l.is_active and l.ends_at <= now())
        group by 1, 2
      )
      select m.month, c.id as class_id, c.name as class_name,
             (coalesce(p.amount, 0) - coalesce(r.amount, 0))::bigint as revenue,
             coalesce(k.amount, 0)::bigint as tutor_cost,
             coalesce(o.amount, 0)::bigint as overhead
      from months m cross join app.classes c
      left join paid p on p.class_id = c.id and p.month = m.month
      left join refunded r on r.class_id = c.id and r.month = m.month
      left join cost k on k.class_id = c.id and k.month = m.month
      left join overhead_m o on o.class_id = c.id and o.month = m.month
      order by m.month, c.name`;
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
