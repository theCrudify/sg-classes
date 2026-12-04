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

  it('reports the lesson length rules from settings beside the feature switches', async () => {
    const settings = {
      flag: async () => true,
      int: async (k: string) =>
        ({ lesson_min_minutes: 30, lesson_max_minutes: 240, lesson_step_minutes: 15 })[k] ?? 0,
    };
    const features = await new MetaService(new FakeMeta(), settings as never).features();
    expect(features).toMatchObject({
      packages: true,
      lessonRules: { minMinutes: 30, maxMinutes: 240, stepMinutes: 15 },
    });
  });
});
