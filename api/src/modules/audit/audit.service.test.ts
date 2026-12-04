import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import type { AuditEntry, AuditRow, IAuditRepository } from './audit.repository.js';
import { AuditService } from './audit.service.js';

class FakeAudit implements IAuditRepository {
  rows: AuditRow[] = Array.from({ length: 3 }, (_, i) => ({
    id: `00000000-0000-4000-8000-00000000000${i}`,
    actor_id: null,
    actor_name: null,
    action: 'test',
    entity: i === 0 ? 'invoice' : 'class',
    entity_id: null,
    before: null,
    after: null,
    reason: null,
    created_at: new Date(Date.UTC(2026, 0, 3 - i)),
  }));
  async record(_e: AuditEntry) {}
  async list(q: { entity?: string | undefined; page: number; limit: number }) {
    const hits = this.rows.filter((r) => !q.entity || r.entity === q.entity);
    return hits
      .slice((q.page - 1) * q.limit, q.page * q.limit)
      .map((r) => ({ ...r, total_count: hits.length }));
  }
}

describe('AuditService', () => {
  it('pages with a total and keeps the entity filter', async () => {
    const service = new AuditService(new FakeUnitOfWork({ audit: new FakeAudit() }));
    const q = { sort: 'createdAt', dir: 'desc', page: 1, limit: 2 } as const;
    const page = await service.list(q);
    expect(page).toMatchObject({ total: 3, page: 1, limit: 2 });
    expect(page.items).toHaveLength(2);
    expect(await service.list({ ...q, entity: 'invoice' })).toMatchObject({ total: 1 });
  });
});
