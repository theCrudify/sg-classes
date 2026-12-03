import { Router } from 'express';
import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { AuthController } from './auth.controller.js';
import { MeResponse, UpdateMeRequest } from './auth.dto.js';

registry.registerPath({
  method: 'get',
  path: '/me',
  tags: ['Me'],
  summary: 'Current user: id, name, email, role and preferred locale',
  responses: {
    200: { description: 'The caller', content: { 'application/json': { schema: MeResponse } } },
    ...errorResponses(),
  },
});
registry.registerPath({
  method: 'patch',
  path: '/me',
  tags: ['Me'],
  summary: 'Set the preferred locale',
  request: { body: { content: { 'application/json': { schema: UpdateMeRequest.body } } } },
  responses: {
    200: { description: 'The caller', content: { 'application/json': { schema: MeResponse } } },
    ...errorResponses(),
  },
});

export function authRoutes(controller: AuthController): Router {
  const router = Router();
  router.get('/me', controller.me);
  router.patch('/me', validate(UpdateMeRequest), controller.updateMe);
  return router;
}
