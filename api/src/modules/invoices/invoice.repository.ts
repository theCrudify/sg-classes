import type { Tx } from '../../core/db/Database.js';
import type { InvoiceKind, InvoiceStatus } from '../../core/codes.generated.js';
import { afterCursor, type Cursor, NEWEST_FIRST } from '../../core/http/pagination.js';

export interface InvoiceRow {
  id: string;
  number: string;
  enrollment_id: string;
  student_id: string;
  student_name: string;
  class_id: string;
  class_name: string;
  kind: InvoiceKind;
  hours: number;
  rate_snapshot: bigint;
  amount: bigint;
  credit_applied: bigint;
  amount_due: bigint | null;
  status: InvoiceStatus;
  issued_at: Date;
  due_at: Date;
  paid_at: Date | null;
  payment_method: string | null;
  payment_ref: string | null;
  claimed_at: Date | null;
  claim_ref: string | null;
  voided_at: Date | null;
  void_reason: string | null;
  created_at: Date;
}

export interface NewInvoice {
  enrollmentId: string;
  studentId: string;
  classId: string;
  kind: InvoiceKind;
  hours: number;
  rate: bigint;
  dueAt: Date;
}

export interface InvoiceChange {
  status?: InvoiceStatus;
  due_at?: Date;
  paid_at?: Date | null;
  paid_by?: string | null;
  payment_method?: string | null;
  payment_ref?: string | null;
  claimed_at?: Date | null;
  claim_ref?: string | null;
  voided_at?: Date | null;
  void_reason?: string | null;
}

export interface InvoiceFilter {
  studentId?: string;
  status?: InvoiceStatus;
  claimed?: boolean;
}

export interface IInvoiceRepository {
  insert(input: NewInvoice): Promise<InvoiceRow>;
  find(id: string, filter?: InvoiceFilter): Promise<InvoiceRow | null>;
  lock(id: string): Promise<InvoiceRow | null>;
  list(filter: InvoiceFilter, cursor: Cursor | undefined, take: number): Promise<InvoiceRow[]>;
  update(id: string, change: InvoiceChange): Promise<void>;
  countPaid(enrollmentId: string, exceptId: string): Promise<number>;
  isMethodEnabled(code: string): Promise<boolean>;
}

const select = {
  id: true,
  number: true,
  enrollment_id: true,
  student_id: true,
  class_id: true,
  kind: true,
  hours: true,
  rate_snapshot: true,
  amount: true,
  credit_applied: true,
  amount_due: true,
  status: true,
  issued_at: true,
  due_at: true,
  paid_at: true,
  payment_method: true,
  payment_ref: true,
  claimed_at: true,
  claim_ref: true,
  voided_at: true,
  void_reason: true,
  created_at: true,
  classes: { select: { name: true } },
  profiles_invoices_student_idToprofiles: { select: { full_name: true } },
} as const;

type Selected = {
  classes: { name: string };
  profiles_invoices_student_idToprofiles: { full_name: string };
} & Omit<InvoiceRow, 'class_name' | 'student_name'>;

function flatten(r: Selected): InvoiceRow {
  const { classes, profiles_invoices_student_idToprofiles: student, ...rest } = r;
  return { ...rest, class_name: classes.name, student_name: student.full_name };
}

function where(f: InvoiceFilter) {
  return {
    ...(f.studentId ? { student_id: f.studentId } : {}),
    ...(f.status ? { status: f.status } : {}),
    ...(f.claimed === undefined ? {} : f.claimed ? { claimed_at: { not: null } } : { claimed_at: null }),
  };
}

export class InvoiceRepository implements IInvoiceRepository {
  constructor(private readonly db: Tx) {}

  async insert(i: NewInvoice): Promise<InvoiceRow> {
    const row = await this.db.invoices.create({
      // number defaults to app.next_invoice_number() (INV-YYYY-NNNNN).
      data: {
        enrollment_id: i.enrollmentId,
        student_id: i.studentId,
        class_id: i.classId,
        kind: i.kind,
        hours: i.hours,
        rate_snapshot: i.rate,
        amount: i.rate * BigInt(i.hours),
        due_at: i.dueAt,
      },
      select,
    });
    return flatten(row as Selected);
  }

  async find(id: string, filter: InvoiceFilter = {}): Promise<InvoiceRow | null> {
    const row = await this.db.invoices.findFirst({ where: { id, ...where(filter) }, select });
    return row ? flatten(row as Selected) : null;
  }

  async lock(id: string): Promise<InvoiceRow | null> {
    const rows = await this.db.$queryRaw<
      { id: string }[]
    >`select id from app.invoices where id = ${id}::uuid for update`;
    return rows[0] ? this.find(id) : null;
  }

  async list(filter: InvoiceFilter, cursor: Cursor | undefined, take: number): Promise<InvoiceRow[]> {
    const rows = await this.db.invoices.findMany({
      where: { ...where(filter), ...afterCursor(cursor) },
      orderBy: NEWEST_FIRST,
      take,
      select,
    });
    return rows.map((r) => flatten(r as Selected));
  }

  async update(id: string, change: InvoiceChange): Promise<void> {
    await this.db.invoices.update({ where: { id }, data: change });
  }

  countPaid(enrollmentId: string, exceptId: string): Promise<number> {
    return this.db.invoices.count({
      where: { enrollment_id: enrollmentId, id: { not: exceptId }, invoice_statuses: { is_paid: true } },
    });
  }

  async isMethodEnabled(code: string): Promise<boolean> {
    return (await this.db.payment_methods.count({ where: { code, is_enabled: true } })) > 0;
  }
}
