import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { NotificationController } from './notification.controller.js';
import { Inbox, InboxRequest, ReadRequest } from './notification.dto.js';

registry.registerPath({
  method: 'get',
  path: '/me/notifications',
  tags: ['Me'],
  summary: 'In-app notifications with the unread count',
  request: { query: InboxRequest.query },
  responses: {
    200: { description: 'Inbox', content: { 'application/json': { schema: Inbox } } },
    ...errorResponses(),
  },
});
registry.registerPath({
  method: 'post',
  path: '/me/notifications/{id}/read',
  tags: ['Me'],
  summary: 'Mark one as read',
  request: { params: ReadRequest.params },
  responses: {
    200: {
      description: 'Done',
      content: { 'application/json': { schema: z.object({ ok: z.boolean() }).meta({ id: 'Ok' }) } },
    },
    ...errorResponses('NOT_FOUND'),
  },
});

export function notificationRoutes(c: NotificationController, gate: RequestHandler): Router {
  const router = Router();
  router.get('/me/notifications', gate, validate(InboxRequest), c.inbox);
  router.post('/me/notifications/:id/read', gate, validate(ReadRequest), c.read);
  return router;
}
