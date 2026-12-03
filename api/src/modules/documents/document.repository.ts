import type { Tx } from '../../core/db/Database.js';

export interface InvoiceDocRow {
  id: string;
  number: string;
  student_id: string;
  student_name: string;
  student_email: string;
  class_name: string;
  kind: string;
  hours: number;
  rate_snapshot: bigint;
  amount: bigint;
  credit_applied: bigint;
  status: string;
  is_paid: boolean;
  issued_at: Date;
  due_at: Date;
  paid_at: Date | null;
  payment_method: string | null;
  payment_ref: string | null;
}

export interface CreditNoteRow {
  id: string;
  number: string;
  student_id: string;
  student_name: string;
  class_name: string;
  invoice_number: string;
  minutes: number;
  rate_snapshot: bigint;
  amount: bigint;
  reason: string;
  status: string;
  created_at: Date;
  payment_ref: string | null;
}

export interface IDocumentRepository {
  invoice(id: string, studentId?: string): Promise<InvoiceDocRow | null>;
  creditNote(id: string, studentId?: string): Promise<CreditNoteRow | null>;
}

export class DocumentRepository implements IDocumentRepository {
  constructor(private readonly db: Tx) {}

  async invoice(id: string, studentId?: string): Promise<InvoiceDocRow | null> {
    const rows = await this.db.$queryRaw<InvoiceDocRow[]>`
      select i.id, i.number, i.student_id, p.full_name as student_name, p.email as student_email, c.name as class_name,
             i.kind, i.hours, i.rate_snapshot, i.amount, i.credit_applied, i.status, s.is_paid, i.issued_at, i.due_at,
             i.paid_at, i.payment_method, i.payment_ref
      from app.invoices i
      join app.invoice_statuses s on s.code = i.status
      join app.profiles p on p.id = i.student_id
      join app.classes c on c.id = i.class_id
      where i.id = ${id}::uuid and (${studentId ?? null}::uuid is null or i.student_id = ${studentId ?? null}::uuid)`;
    return rows[0] ?? null;
  }

  async creditNote(id: string, studentId?: string): Promise<CreditNoteRow | null> {
    const rows = await this.db.$queryRaw<CreditNoteRow[]>`
      select f.id, f.number, e.student_id, p.full_name as student_name, c.name as class_name, i.number as invoice_number,
             f.minutes, f.rate_snapshot, f.amount, f.reason, f.status, f.created_at, f.payment_ref
      from app.refunds f
      join app.enrollments e on e.id = f.enrollment_id
      join app.profiles p on p.id = e.student_id
      join app.classes c on c.id = e.class_id
      join app.invoices i on i.id = f.invoice_id
      where f.id = ${id}::uuid and (${studentId ?? null}::uuid is null or e.student_id = ${studentId ?? null}::uuid)`;
    return rows[0] ?? null;
  }
}
