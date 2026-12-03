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

export interface IEnrollmentRepository {
  findLive(classId: string, studentId: string): Promise<EnrollmentRow | null>;
  insertPending(classId: string, studentId: string, seatHeldUntil: Date): Promise<EnrollmentRow>;
  lock(id: string): Promise<EnrollmentRow | null>;
  update(id: string, change: EnrollmentChange): Promise<void>;
  /** D3: unpaid initial invoices past due are voided and their pending enrollment ends. */
  expireUnpaidHolds(now: Date): Promise<number>;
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
