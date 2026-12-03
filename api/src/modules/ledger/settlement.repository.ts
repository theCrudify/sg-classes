import type { Tx } from '../../core/db/Database.js';
import { ENROLLMENT_STATUS, INVOICE_KIND, LEDGER_KIND } from '../../core/codes.generated.js';

export interface DueLesson {
  id: string;
  class_id: string;
  starts_at: Date;
  ends_at: Date;
}

export interface ExhaustedRow {
  enrollment_id: string;
  student_id: string;
  class_name: string;
}

export interface IssuedTopUp {
  id: string;
  enrollment_id: string;
  student_id: string;
}

// Arbitrary constant key for the settlement advisory lock (transaction-scoped, pooler-safe).
const SETTLE_LOCK = 734_221;

export interface ISettlementRepository {
  tryLock(): Promise<boolean>;
  lock(): Promise<void>;
  dueLessons(now: Date, classId: string | undefined, limit: number): Promise<DueLesson[]>;
  debitLesson(lesson: DueLesson, minutes: number): Promise<number>;
  markSettled(lessonId: string, now: Date): Promise<void>;
  exhaustEmpty(holdUntil: Date): Promise<ExhaustedRow[]>;
  issueTopUps(thresholdMinutes: number, defaultDue: Date): Promise<IssuedTopUp[]>;
  endExpiredExhausted(now: Date): Promise<number>;
}

export class SettlementRepository implements ISettlementRepository {
  constructor(private readonly db: Tx) {}

  async tryLock(): Promise<boolean> {
    const [row] = await this.db.$queryRaw<
      { ok: boolean }[]
    >`select pg_try_advisory_xact_lock(${SETTLE_LOCK}) as ok`;
    return row?.ok ?? false;
  }

  async lock(): Promise<void> {
    await this.db.$queryRaw`select pg_advisory_xact_lock(${SETTLE_LOCK})::text`;
  }

  dueLessons(now: Date, classId: string | undefined, limit: number): Promise<DueLesson[]> {
    return this.db.$queryRaw<DueLesson[]>`
      select id, class_id, starts_at, ends_at from app.lessons
      where is_active and settled_at is null and ends_at <= ${now}
        and (${classId ?? null}::uuid is null or class_id = ${classId ?? null}::uuid)
      order by starts_at
      limit ${limit}
      for update skip locked`;
  }

  /**
   * One statement for all students of a lesson (D1): every enrollment active at the lesson's
   * start is debited min(duration, balance) at its latest paid package rate. Lessons before
   * activation never debit; ON CONFLICT keeps a re-run from debiting twice.
   */
  debitLesson(lesson: DueLesson, minutes: number): Promise<number> {
    return this.db.$executeRaw`
      with targets as (
        select e.id from app.enrollments e
        join app.enrollment_statuses s on s.code = e.status
        where e.class_id = ${lesson.class_id}::uuid and s.debits_hours and e.activated_at <= ${lesson.starts_at}
        for update of e
      ), balances as (
        select t.id,
               (select coalesce(sum(h.delta_minutes), 0) from app.hour_ledger h where h.enrollment_id = t.id)::int as balance,
               (select i.rate_snapshot from app.invoices i join app.invoice_statuses st on st.code = i.status
                where i.enrollment_id = t.id and st.is_paid order by i.paid_at desc limit 1) as rate
        from targets t
      )
      insert into app.hour_ledger (enrollment_id, kind, delta_minutes, rate_snapshot, lesson_id)
      select id, ${LEDGER_KIND.lesson}, -least(${minutes}::int, balance), coalesce(rate, 0), ${lesson.id}::uuid
      from balances where balance > 0
      on conflict do nothing`;
  }

  async markSettled(lessonId: string, now: Date): Promise<void> {
    await this.db.lessons.update({ where: { id: lessonId }, data: { settled_at: now } });
  }

  /** Balance 0 → exhausted, seat held for exhausted_hold_days (D3). */
  exhaustEmpty(holdUntil: Date): Promise<ExhaustedRow[]> {
    return this.db.$queryRaw<ExhaustedRow[]>`
      update app.enrollments e
      set status = ${ENROLLMENT_STATUS.exhausted}, seat_held_until = ${holdUntil}
      from app.enrollment_statuses s, app.classes c
      where s.code = e.status and s.debits_hours and c.id = e.class_id
        and (select coalesce(sum(h.delta_minutes), 0) from app.hour_ledger h where h.enrollment_id = e.id) <= 0
      returning e.id as enrollment_id, e.student_id, c.name as class_name`;
  }

  /**
   * Below the threshold with no open invoice → one top_up invoice at today's class price.
   * The one-open-invoice unique index makes a second run a no-op (scenario 20).
   */
  issueTopUps(thresholdMinutes: number, defaultDue: Date): Promise<IssuedTopUp[]> {
    return this.db.$queryRaw<IssuedTopUp[]>`
      insert into app.invoices (enrollment_id, student_id, class_id, kind, hours, rate_snapshot, amount, due_at)
      select e.id, e.student_id, e.class_id, ${INVOICE_KIND.top_up}, c.package_hours, r.student_rate,
             c.package_hours * r.student_rate, coalesce(e.seat_held_until, ${defaultDue})
      from app.enrollments e
      join app.enrollment_statuses s on s.code = e.status
      join app.classes c on c.id = e.class_id
      join app.class_rates r on r.class_id = c.id
      where s.is_live and s.grants_access
        and not exists (select 1 from app.invoices i where i.enrollment_id = e.id and i.is_open)
        and (select coalesce(sum(h.delta_minutes), 0) from app.hour_ledger h where h.enrollment_id = e.id) < ${thresholdMinutes}
      on conflict do nothing
      returning id, enrollment_id, student_id`;
  }

  /** Exhausted past the hold → ended; the seat is released (D3). */
  endExpiredExhausted(now: Date): Promise<number> {
    return this.db.$executeRaw`
      update app.enrollments
      set status = ${ENROLLMENT_STATUS.ended}, ended_at = ${now}, seat_held_until = null
      where status = ${ENROLLMENT_STATUS.exhausted} and seat_held_until <= ${now}`;
  }
}
