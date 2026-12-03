import type { Tx } from '../../core/db/Database.js';

/** The signed account-credit ledger (D10, I1): + from refunds kept as credit, − when applied. */
export interface ICreditRepository {
  balance(studentId: string): Promise<number>;
  insert(row: { studentId: string; amount: bigint; refundId?: string; invoiceId?: string }): Promise<void>;
}

export class CreditRepository implements ICreditRepository {
  constructor(private readonly db: Tx) {}

  async balance(studentId: string): Promise<number> {
    const agg = await this.db.account_credits.aggregate({
      where: { student_id: studentId },
      _sum: { amount: true },
    });
    return Number(agg._sum.amount ?? 0n);
  }

  async insert(row: {
    studentId: string;
    amount: bigint;
    refundId?: string;
    invoiceId?: string;
  }): Promise<void> {
    await this.db.account_credits.create({
      data: {
        student_id: row.studentId,
        amount: row.amount,
        refund_id: row.refundId ?? null,
        applied_invoice_id: row.invoiceId ?? null,
      },
    });
  }
}
