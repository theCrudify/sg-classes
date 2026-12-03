import { z } from 'zod';
import { PageQuery, pageSchema } from '../../core/http/pagination.js';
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
export const AuditPage = pageSchema(AuditItem, 'AuditPage');
export type AuditItemDto = z.infer<typeof AuditItem>;

export const ListAuditRequest = {
  query: PageQuery.extend({ entity: z.string().max(50).optional() }).strict(),
};
export type ListAuditDto = RequestDto<typeof ListAuditRequest>;
