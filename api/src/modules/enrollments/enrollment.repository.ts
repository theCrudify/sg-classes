import type { Tx } from '../../core/db/Database.js';
import {
  ENROLLMENT_STATUS,
  INVOICE_KIND,
  INVOICE_STATUS,
  type EnrollmentStatus,
} from '../../core/codes.generated.js';

export interface EnrollmentRow {
  id: string;
  class_id: string;
  student_id: string;
  status: EnrollmentStatus;
  activated_at: Date | null;
  seat_held_until: Date | null;
  ended_at: Date | null;
  created_at: Date;
}

export interface EnrollmentChange {
  status?: EnrollmentStatus;
  activated_at?: Date | null;
  seat_held_until?: Date | null;
  ended_at?: Date | null;
}

/** A student's class card: enrollment, balance, next lesson and any open invoice, in one row. */
export interface StudentClassRow {
  enrollment_id: string;
  class_id: string;
  class_name: string;
  description: string;
  tutor_name: string;
  package_hours: number;
  student_rate: bigint;
  status: EnrollmentStatus;
  debits_hours: boolean;
  activated_at: Date | null;
  seat_held_until: Date | null;
  balance_minutes: number;
  next_lesson_at: Date | null;
  open_invoice: { id: string; number: string; amount: number; dueAt: string; kind: string } | null;
  created_at: Date;
}

export interface IEnrollmentRepository {
  findLive(classId: string, studentId: string): Promise<EnrollmentRow | null>;
  insertPending(classId: string, studentId: string, seatHeldUntil: Date): Promise<EnrollmentRow>;
  lock(id: string): Promise<EnrollmentRow | null>;
  update(id: string, change: EnrollmentChange): Promise<void>;
  /** D3: unpaid initial invoices past due are voided and their pending enrollment ends. */
  expireUnpaidHolds(now: Date): Promise<number>;
  /** Paid classes only (A3.5): enrollments whose status grants access. */
  listAccessible(studentId: string, now: Date, classId?: string): Promise<StudentClassRow[]>;
  /** The student's latest enrollment in a class, whatever its status (for ended-enrollment logbooks). */
  findLatest(classId: string, studentId: string): Promise<EnrollmentRow | null>;
}

const columns = {
  id: true,
  class_id: true,
  student_id: true,
  status: true,
  activated_at: true,
  seat_held_until: true,
  ended_at: true,
  created_at: true,
} as const;

export class EnrollmentRepository implements IEnrollmentRepository {
  constructor(private readonly db: Tx) {}

  async findLive(classId: string, studentId: string): Promise<EnrollmentRow | null> {
    return (await this.db.enrollments.findFirst({
      where: { class_id: classId, student_id: studentId, is_live: true },
      select: columns,
    })) as EnrollmentRow | null;
  }

  async insertPending(classId: string, studentId: string, seatHeldUntil: Date): Promise<EnrollmentRow> {
    return (await this.db.enrollments.create({
      data: {
        class_id: classId,
        student_id: studentId,
        status: ENROLLMENT_STATUS.pending,
        seat_held_until: seatHeldUntil,
      },
      select: columns,
    })) as EnrollmentRow;
  }

  async lock(id: string): Promise<EnrollmentRow | null> {
    const rows = await this.db.$queryRaw<EnrollmentRow[]>`
      select id, class_id, student_id, status, activated_at, seat_held_until, ended_at, created_at
      from app.enrollments where id = ${id}::uuid for update`;
    return rows[0] ?? null;
  }

  async update(id: string, change: EnrollmentChange): Promise<void> {
    await this.db.enrollments.update({ where: { id }, data: change });
  }

  listAccessible(studentId: string, now: Date, classId?: string): Promise<StudentClassRow[]> {
    return this.db.$queryRaw<StudentClassRow[]>`
      select e.id as enrollment_id, e.class_id, c.name as class_name, c.description, t.full_name as tutor_name, c.package_hours, cr.student_rate,
             e.status, s.debits_hours, e.activated_at, e.seat_held_until, e.created_at,
             (select coalesce(sum(h.delta_minutes), 0) from app.hour_ledger h where h.enrollment_id = e.id)::int as balance_minutes,
             case when s.debits_hours then (
               select min(l.starts_at) from app.lessons l
               where l.class_id = e.class_id and l.is_active and l.starts_at > ${now}) end as next_lesson_at,
             (select json_build_object('id', i.id, 'number', i.number, 'amount', i.amount, 'dueAt', i.due_at, 'kind', i.kind)
              from app.invoices i where i.enrollment_id = e.id and i.is_open) as open_invoice
      from app.enrollments e
      join app.enrollment_statuses s on s.code = e.status
      join app.classes c on c.id = e.class_id
      join app.class_rates cr on cr.class_id = c.id
      join app.profiles t on t.id = c.tutor_id
      where e.student_id = ${studentId}::uuid and s.grants_access
        and (${classId ?? null}::uuid is null or e.class_id = ${classId ?? null}::uuid)
      order by e.created_at desc
      limit 100`;
  }

  async findLatest(classId: string, studentId: string): Promise<EnrollmentRow | null> {
    return (await this.db.enrollments.findFirst({
      where: { class_id: classId, student_id: studentId },
      orderBy: { created_at: 'desc' },
      select: columns,
    })) as EnrollmentRow | null;
  }

  async expireUnpaidHolds(now: Date): Promise<number> {
    // Set-based and idempotent: one statement voids, ends and audits every expired hold.
    return this.db.$executeRaw`
      with expired as (
        update app.invoices i
        set status = ${INVOICE_STATUS.void}, voided_at = ${now}, void_reason = 'Payment window expired'
        from app.enrollments e
        where e.id = i.enrollment_id and i.kind = ${INVOICE_KIND.initial} and i.is_open
          and i.due_at <= ${now} and e.status = ${ENROLLMENT_STATUS.pending}
        returning i.id, i.enrollment_id
      ), ended as (
        update app.enrollments e
        set status = ${ENROLLMENT_STATUS.ended}, ended_at = ${now}, seat_held_until = null
        where e.id in (select enrollment_id from expired)
        returning e.id
      )
      insert into app.audit_log (actor_id, action, entity, entity_id, reason)
      select null, 'invoice.expire', 'invoice', id, 'Payment window expired' from expired`;
  }
}
