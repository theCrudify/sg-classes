import { describe, expect, it } from 'vitest';
import type { CodeRow, IMetaRepository } from './meta.repository.js';
import { MetaService } from './meta.service.js';

const rows: CodeRow[] = [
  {
    type: 'invoice_statuses',
    code: 'unpaid',
    label_en: 'Unpaid',
    label_id: 'Belum dibayar',
    sort_order: 1,
    tone: 'accent',
    flags: { is_open: true, is_paid: false },
  },
  {
    type: 'invoice_statuses',
    code: 'paid',
    label_en: 'Paid',
    label_id: 'Lunas',
    sort_order: 2,
    tone: 'success',
    flags: { is_open: false, is_paid: true },
  },
  {
    type: 'roles',
    code: 'admin',
    label_en: 'Admin',
    label_id: 'Admin',
    sort_order: 1,
    tone: 'neutral',
    flags: {},
  },
];

class FakeMeta implements IMetaRepository {
  async listCodes() {
    return rows;
  }
}

describe('MetaService', () => {
  it('groups codes by table with both labels, tone and flags', async () => {
    const { groups } = await new MetaService(new FakeMeta()).codes();
    expect(Object.keys(groups)).toEqual(['invoice_statuses', 'roles']);
    expect(groups.invoice_statuses?.[1]).toEqual({
      code: 'paid',
      labelEn: 'Paid',
      labelId: 'Lunas',
      sortOrder: 2,
      tone: 'success',
      flags: { is_open: false, is_paid: true },
    });
  });
});
