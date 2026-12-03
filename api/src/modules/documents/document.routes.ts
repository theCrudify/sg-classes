import { ROLE } from '../../core/codes.generated.js';
import { Router } from 'express';
import { validate } from '../../core/middlewares/validate.js';
import { requireRole } from '../../core/middlewares/requireRole.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { DocumentController } from './document.controller.js';
import { DocumentRequest } from './document.dto.js';

registry.registerPath({
  method: 'get',
  path: '/documents/{kind}/{id}.pdf',
  tags: ['Student', 'Admin'],
  summary: 'Invoice, receipt or credit note PDF; a student gets only their own',
  request: { params: DocumentRequest.params },
  responses: {
    200: {
      description: 'PDF',
      content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } },
    },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});

export function documentRoutes(c: DocumentController): Router {
  const router = Router();
  // Express 5 path syntax: the ".pdf" suffix is literal after the :id parameter.
  router.get(
    '/documents/:kind/:id.pdf',
    requireRole(ROLE.student, ROLE.admin),
    validate(DocumentRequest),
    c.download,
  );
  return router;
}
