import type { Tx } from '../../core/db/Database.js';
import type { LedgerKind } from '../../core/codes.generated.js';

export interface NewLedgerEntry {
  enrollmentId: string;
  kind: LedgerKind;
  deltaMinutes: number;
  rateSnapshot: bigint;
  invoiceId?: string;
  lessonId?: string;
  posting?: number;
  note?: string;
  createdBy?: string;
}

export interface ILedgerRepository {
  /** Balance = SUM(delta_minutes) over the append-only ledger (D1). */
  balance(enrollmentId: string): Promise<number>;
  insert(entry: NewLedgerEntry): Promise<void>;
  /** How many times this invoice has been paid (purchase rows), for the next posting number. */
  postings(invoiceId: string, kind: LedgerKind): Promise<number>;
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
        posting: e.posting ?? 1,
        note: e.note ?? null,
        created_by: e.createdBy ?? null,
      },
    });
  }

  postings(invoiceId: string, kind: LedgerKind): Promise<number> {
    return this.db.hour_ledger.count({ where: { invoice_id: invoiceId, kind } });
  }
}
