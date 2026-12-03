import type { InboxRow } from './notification.repository.js';
import type { InboxItemDto } from './notification.dto.js';

export function toInboxItem(r: InboxRow): InboxItemDto {
  return {
    id: r.id,
    kind: r.kind,
    payload: r.payload,
    readAt: r.read_at?.toISOString() ?? null,
    createdAt: r.created_at.toISOString(),
  };
}
