import type { AuditRow } from './audit.repository.js';
import type { AuditItemDto } from './audit.dto.js';

export function toAuditDto(r: AuditRow): AuditItemDto {
  return {
    id: r.id,
    actorId: r.actor_id,
    actorName: r.actor_name,
    action: r.action,
    entity: r.entity,
    entityId: r.entity_id,
    before: r.before,
    after: r.after,
    reason: r.reason,
    createdAt: r.created_at.toISOString(),
  };
}
