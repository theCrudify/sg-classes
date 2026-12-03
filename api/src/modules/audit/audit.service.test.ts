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
  async list(filter: { entity?: string }, _c: unknown, take: number) {
    return this.rows.filter((r) => !filter.entity || r.entity === filter.entity).slice(0, take);
  }
}

describe('AuditService', () => {
  it('pages with a cursor when more rows exist', async () => {
    const service = new AuditService(new FakeUnitOfWork({ audit: new FakeAudit() }));
    const page = await service.list({ limit: 2 });
    expect(page.items).toHaveLength(2);
    expect(page.nextCursor).not.toBeNull();
    expect((await service.list({ limit: 2, entity: 'invoice' })).nextCursor).toBeNull();
  });
});
