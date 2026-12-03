import { z } from 'zod';
import { NOTIFICATION_KIND } from '../../core/codes.generated.js';
import { PageQuery } from '../../core/http/pagination.js';
import type { RequestDto } from '../../core/middlewares/validate.js';

export const InboxItem = z
  .object({
    id: z.uuid(),
    kind: z.enum(NOTIFICATION_KIND),
    payload: z.record(z.string(), z.union([z.string(), z.number()])),
    readAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'InboxItem' });
export type InboxItemDto = z.infer<typeof InboxItem>;
export const Inbox = z
  .object({ items: z.array(InboxItem), nextCursor: z.string().nullable(), unread: z.number().int() })
  .meta({ id: 'Inbox' });

export const InboxRequest = { query: PageQuery.strict() };
export type InboxRequestDto = RequestDto<typeof InboxRequest>;
export const ReadRequest = { params: z.object({ id: z.uuid() }).strict() };
export type ReadRequestDto = RequestDto<typeof ReadRequest>;
