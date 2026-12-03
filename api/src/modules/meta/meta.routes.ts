import { Router } from 'express';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { MetaController } from './meta.controller.js';
import { CodesResponse, Features } from './meta.dto.js';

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

registry.registerPath({
  method: 'get',
  path: '/meta/features',
  tags: ['Meta'],
  summary: 'Extensions switched on',
  responses: {
    200: { description: 'Features', content: { 'application/json': { schema: Features } } },
    ...errorResponses(),
  },
});

export function metaRoutes(controller: MetaController): Router {
  const router = Router();
  router.get('/meta/codes', controller.codes);
  router.get('/meta/features', controller.features);
  return router;
}
