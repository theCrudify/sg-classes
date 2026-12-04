import { z } from 'zod';
import { listQuery, listSchema } from '../../core/http/listing.js';
import type { RequestDto } from '../../core/middlewares/validate.js';

export const AuditItem = z
  .object({
    id: z.uuid(),
    actorId: z.uuid().nullable(),
    actorName: z.string().nullable(),
    action: z.string(),
    entity: z.string(),
    entityId: z.uuid().nullable(),
    before: z.unknown(),
    after: z.unknown(),
    reason: z.string().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'AuditItem' });
export const AuditList = listSchema(AuditItem, 'AuditList');
export type AuditItemDto = z.infer<typeof AuditItem>;

export const AUDIT_SORTS = ['createdAt', 'actor', 'action', 'entity'] as const;
export const ListAuditRequest = {
  query: listQuery(AUDIT_SORTS, { sort: 'createdAt', dir: 'desc' })
    .extend({ entity: z.string().max(50).optional() })
    .strict(),
};
export type ListAuditDto = RequestDto<typeof ListAuditRequest>;
