import { Router } from 'express';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { MetaController } from './meta.controller.js';
import { CodesResponse } from './meta.dto.js';

registry.registerPath({
  method: 'get',
  path: '/meta/codes',
  tags: ['Meta'],
  summary: 'Reference codes with labels in both languages and their flags',
  responses: {
    200: { description: 'Codes', content: { 'application/json': { schema: CodesResponse } } },
    ...errorResponses(),
  },
});

export function metaRoutes(controller: MetaController): Router {
  const router = Router();
  router.get('/meta/codes', controller.codes);
  return router;
}
