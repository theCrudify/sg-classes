import type { Tx } from '../../core/db/Database.js';

export interface CodeRow {
  type: string;
  code: string;
  label_en: string;
  label_id: string;
  sort_order: number;
  tone: string;
  flags: Record<string, boolean>;
}

export interface IMetaRepository {
  listCodes(): Promise<CodeRow[]>;
}

export class MetaRepository implements IMetaRepository {
  constructor(private readonly db: Tx) {}

  /** Every reference table in one query; behaviour flags are whatever columns a table adds. */
  listCodes(): Promise<CodeRow[]> {
    return this.db.$queryRaw<CodeRow[]>`
      with codes as (
        select 'roles' as type, to_jsonb(t) as j from app.roles t
        union all select 'locales', to_jsonb(t) from app.locales t
        union all select 'class_statuses', to_jsonb(t) from app.class_statuses t
        union all select 'enrollment_statuses', to_jsonb(t) from app.enrollment_statuses t
        union all select 'invoice_kinds', to_jsonb(t) from app.invoice_kinds t
        union all select 'invoice_statuses', to_jsonb(t) from app.invoice_statuses t
        union all select 'ledger_kinds', to_jsonb(t) from app.ledger_kinds t
        union all select 'lesson_statuses', to_jsonb(t) from app.lesson_statuses t
        union all select 'logbook_statuses', to_jsonb(t) from app.logbook_statuses t
        union all select 'review_actions', to_jsonb(t) from app.review_actions t
        union all select 'payment_methods', to_jsonb(t) from app.payment_methods t
        union all select 'refund_statuses', to_jsonb(t) from app.refund_statuses t
        union all select 'cost_categories', to_jsonb(t) from app.cost_categories t
        union all select 'payout_statuses', to_jsonb(t) from app.payout_statuses t
        union all select 'notification_kinds', to_jsonb(t) - 'default_channels' from app.notification_kinds t
      )
      select type, j ->> 'code' as code, j ->> 'label_en' as label_en, j ->> 'label_id' as label_id,
             (j ->> 'sort_order')::int as sort_order, j ->> 'tone' as tone,
             j - array['code', 'label_en', 'label_id', 'sort_order', 'tone'] as flags
      from codes
      order by type, (j ->> 'sort_order')::int`;
  }
}
