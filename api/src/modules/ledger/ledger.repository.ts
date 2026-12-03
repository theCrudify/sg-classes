import type { Tx } from '../../core/db/Database.js';
import { ENROLLMENT_STATUS, ROLE, type LedgerKind } from '../../core/codes.generated.js';
import { afterCursor, type Cursor, NEWEST_FIRST } from '../../core/http/pagination.js';

export interface NewLedgerEntry {
  enrollmentId: string;
  kind: LedgerKind;
  deltaMinutes: number;
  rateSnapshot: bigint;
  invoiceId?: string;
  lessonId?: string;
  refundId?: string;
  posting?: number;
  note?: string;
  createdBy?: string;
}

export interface LedgerRow {
  id: string;
  kind: LedgerKind;
  delta_minutes: number;
  rate_snapshot: bigint;
  note: string | null;
  lesson_id: string | null;
  lesson_starts_at: Date | null;
  invoice_number: string | null;
  created_at: Date;
}

export interface StudentSummaryRow {
  id: string;
  full_name: string;
  email: string;
  created_at: Date;
  enrollments: {
    enrollmentId: string;
    classId: string;
    className: string;
    status: string;
    balanceMinutes: number;
  }[];
}

export interface ILedgerRepository {
  /** Balance = SUM(delta_minutes) over the append-only ledger (D1). */
  balance(enrollmentId: string): Promise<number>;
  insert(entry: NewLedgerEntry): Promise<void>;
  /** How many times this invoice has been paid (purchase rows), for the next posting number. */
  postings(invoiceId: string, kind: LedgerKind): Promise<number>;
  list(enrollmentId: string, cursor: Cursor | undefined, take: number): Promise<LedgerRow[]>;
  /** Students with their hours per class, one query (admin's first pain point). */
  listStudents(cursor: Cursor | undefined, take: number, studentId?: string): Promise<StudentSummaryRow[]>;
  /** Every ledger row of a student across classes, newest first (admin student detail). */
  listForStudent(
    studentId: string,
    take: number,
  ): Promise<(LedgerRow & { class_name: string; enrollment_id: string })[]>;
  /** Exhausted enrollments whose hours came back (a void) return to active. */
  reactivateRestored(): Promise<number>;
}

export class LedgerRepository implements ILedgerRepository {
  constructor(private readonly db: Tx) {}

  async balance(enrollmentId: string): Promise<number> {
    const agg = await this.db.hour_ledger.aggregate({
      where: { enrollment_id: enrollmentId },
      _sum: { delta_minutes: true },
    });
    return agg._sum.delta_minutes ?? 0;
  }

  async insert(e: NewLedgerEntry): Promise<void> {
    await this.db.hour_ledger.create({
      data: {
        enrollment_id: e.enrollmentId,
        kind: e.kind,
        delta_minutes: e.deltaMinutes,
        rate_snapshot: e.rateSnapshot,
        invoice_id: e.invoiceId ?? null,
        lesson_id: e.lessonId ?? null,
        refund_id: e.refundId ?? null,
        posting: e.posting ?? 1,
        note: e.note ?? null,
        created_by: e.createdBy ?? null,
      },
    });
  }

  postings(invoiceId: string, kind: LedgerKind): Promise<number> {
    return this.db.hour_ledger.count({ where: { invoice_id: invoiceId, kind } });
  }

  async list(enrollmentId: string, cursor: Cursor | undefined, take: number): Promise<LedgerRow[]> {
    const rows = await this.db.hour_ledger.findMany({
      where: { enrollment_id: enrollmentId, ...afterCursor(cursor) },
      orderBy: NEWEST_FIRST,
      take,
      select: {
        id: true,
        kind: true,
        delta_minutes: true,
        rate_snapshot: true,
        note: true,
        lesson_id: true,
        created_at: true,
        lessons: { select: { starts_at: true } },
        invoices: { select: { number: true } },
      },
    });
    return rows.map(({ lessons, invoices, ...r }) => ({
      ...r,
      kind: r.kind as LedgerKind,
      lesson_starts_at: lessons?.starts_at ?? null,
      invoice_number: invoices?.number ?? null,
    }));
  }

  listStudents(cursor: Cursor | undefined, take: number, studentId?: string): Promise<StudentSummaryRow[]> {
    return this.db.$queryRaw<StudentSummaryRow[]>`
      select p.id, p.full_name, p.email, p.created_at,
             coalesce((
               select json_agg(json_build_object(
                 'enrollmentId', e.id, 'classId', e.class_id, 'className', c.name, 'status', e.status,
                 'balanceMinutes', (select coalesce(sum(h.delta_minutes), 0) from app.hour_ledger h where h.enrollment_id = e.id))
                 order by e.created_at desc)
               from app.enrollments e join app.classes c on c.id = e.class_id
               where e.student_id = p.id), '[]'::json) as enrollments
      from app.profiles p
      where p.role = ${ROLE.student}
        and (${studentId ?? null}::uuid is null or p.id = ${studentId ?? null}::uuid)
        and (${cursor?.createdAt ?? null}::timestamptz is null
             or (p.created_at, p.id) < (${cursor?.createdAt ?? null}::timestamptz, ${cursor?.id ?? null}::uuid))
      order by p.created_at desc, p.id desc
      limit ${take}`;
  }

  async listForStudent(studentId: string, take: number) {
    const rows = await this.db.hour_ledger.findMany({
      where: { enrollments: { student_id: studentId } },
      orderBy: NEWEST_FIRST,
      take,
      select: {
        id: true,
        enrollment_id: true,
        kind: true,
        delta_minutes: true,
        rate_snapshot: true,
        note: true,
        lesson_id: true,
        created_at: true,
        lessons: { select: { starts_at: true } },
        invoices: { select: { number: true } },
        enrollments: { select: { classes: { select: { name: true } } } },
      },
    });
    return rows.map(({ lessons, invoices, enrollments, ...r }) => ({
      ...r,
      kind: r.kind as LedgerKind,
      lesson_starts_at: lessons?.starts_at ?? null,
      invoice_number: invoices?.number ?? null,
      class_name: enrollments.classes.name,
    }));
  }

  reactivateRestored(): Promise<number> {
    return this.db.$executeRaw`
      update app.enrollments e set status = ${ENROLLMENT_STATUS.active}, seat_held_until = null
      where e.status = ${ENROLLMENT_STATUS.exhausted}
        and (select coalesce(sum(h.delta_minutes), 0) from app.hour_ledger h where h.enrollment_id = e.id) > 0`;
  }
}
