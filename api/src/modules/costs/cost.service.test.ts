import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { ADMIN, FakeAudit } from '../../../tests/fakes/settings.js';
import type { ICostRepository } from './cost.repository.js';
import { CostService } from './cost.service.js';

describe('CostService', () => {
  it('stores the month key as the first day and audits the entry', async () => {
    const inserted: unknown[] = [];
    const costs = {
      insert: async (c: unknown) => (inserted.push(c), 'k1'),
      find: async () => ({
        id: 'k1',
        class_id: null,
        class_name: null,
        month: new Date('2026-11-01'),
        category: 'room',
        amount: 1000000n,
        note: null,
        created_at: new Date(),
      }),
    } as unknown as ICostRepository;
    const audit = new FakeAudit();
    const cost = await new CostService(new FakeUnitOfWork({ costs, audit })).create(ADMIN, {
      classId: null,
      month: '2026-11',
      category: 'room',
      amount: 1000000,
      note: null,
    });
    expect(inserted[0]).toMatchObject({ month: new Date('2026-11-01T00:00:00Z'), classId: null });
    expect(cost).toMatchObject({ month: '2026-11', amount: 1000000, classId: null });
    expect(audit.entries[0]?.action).toBe('cost.create');
  });
});
