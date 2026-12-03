import type { Tx } from '../../core/db/Database.js';
import type { RefundStatus } from '../../core/codes.generated.js';
import { afterCursor, type Cursor, NEWEST_FIRST } from '../../core/http/pagination.js';

export interface RefundRow {
  id: string;
  number: string;
  enrollment_id: string;
  invoice_id: string;
  student_id: string;
  student_name: string;
  class_name: string;
  minutes: number;
  rate_snapshot: bigint;
  amount: bigint;
  reason: string;
  status: RefundStatus;
  created_at: Date;
  paid_at: Date | null;
  payment_ref: string | null;
}

export interface PaidPackage {
  invoice_id: string;
  rate_snapshot: bigint;
}

export interface IRefundRepository {
  insert(r: {
    enrollmentId: string;
    invoiceId: string;
    minutes: number;
    rate: bigint;
    amount: bigint;
    reason: string;
    createdBy: string;
  }): Promise<string>;
  find(id: string, filter?: { studentId?: string }): Promise<RefundRow | null>;
  lock(id: string): Promise<RefundRow | null>;
  list(filter: { studentId?: string }, cursor: Cursor | undefined, take: number): Promise<RefundRow[]>;
  markPaid(id: string, status: RefundStatus, by: string, reference: string, at: Date): Promise<void>;
  /** The latest paid package of an enrollment: its rate prices the refund (I1). */
  latestPaid(enrollmentId: string): Promise<PaidPackage | null>;
}

const select = {
  id: true,
  number: true,
  enrollment_id: true,
  invoice_id: true,
  minutes: true,
  rate_snapshot: true,
  amount: true,
  reason: true,
  status: true,
  created_at: true,
  paid_at: true,
  payment_ref: true,
  enrollments: {
    select: {
      student_id: true,
      profiles: { select: { full_name: true } },
      classes: { select: { name: true } },
    },
  },
} as const;

type Selected = Omit<RefundRow, 'student_id' | 'student_name' | 'class_name'> & {
  enrollments: { student_id: string; profiles: { full_name: string }; classes: { name: string } };
};
const flatten = ({ enrollments: e, ...r }: Selected): RefundRow => ({
  ...r,
  student_id: e.student_id,
  student_name: e.profiles.full_name,
  class_name: e.classes.name,
});

export class RefundRepository implements IRefundRepository {
  constructor(private readonly db: Tx) {}

  async insert(r: {
    enrollmentId: string;
    invoiceId: string;
    minutes: number;
    rate: bigint;
    amount: bigint;
    reason: string;
    createdBy: string;
  }) {
    const row = await this.db.refunds.create({
      data: {
        enrollment_id: r.enrollmentId,
        invoice_id: r.invoiceId,
        minutes: r.minutes,
        rate_snapshot: r.rate,
        amount: r.amount,
        reason: r.reason,
        created_by: r.createdBy,
      },
      select: { id: true },
    });
    return row.id;
  }

  async find(id: string, filter: { studentId?: string } = {}) {
    const row = await this.db.refunds.findFirst({
      where: { id, ...(filter.studentId ? { enrollments: { student_id: filter.studentId } } : {}) },
      select,
    });
    return row ? flatten(row as Selected) : null;
  }

  async lock(id: string) {
    const rows = await this.db.$queryRaw<
      { id: string }[]
    >`select id from app.refunds where id = ${id}::uuid for update`;
    return rows[0] ? this.find(id) : null;
  }

  async list(filter: { studentId?: string }, cursor: Cursor | undefined, take: number) {
    const rows = await this.db.refunds.findMany({
      where: {
        ...(filter.studentId ? { enrollments: { student_id: filter.studentId } } : {}),
        ...afterCursor(cursor),
      },
      orderBy: NEWEST_FIRST,
      take,
      select,
    });
    return rows.map((r) => flatten(r as Selected));
  }

  async markPaid(id: string, status: RefundStatus, by: string, reference: string, at: Date) {
    await this.db.refunds.update({
      where: { id },
      data: { status, paid_by: by, payment_ref: reference, paid_at: at },
    });
  }

  async latestPaid(enrollmentId: string) {
    return this.db.invoices
      .findFirst({
        where: { enrollment_id: enrollmentId, invoice_statuses: { is_paid: true } },
        orderBy: { paid_at: 'desc' },
        select: { id: true, rate_snapshot: true },
      })
      .then((r) => (r ? { invoice_id: r.id, rate_snapshot: r.rate_snapshot } : null));
  }
}
