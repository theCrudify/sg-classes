import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { AuditController } from './audit.controller.js';
import { AuditList, ListAuditRequest } from './audit.dto.js';

registry.registerPath({
  method: 'get',
  path: '/admin/audit-log',
  tags: ['Admin'],
  summary: 'Audit log of every money, rate, setting and approval action',
  request: { query: ListAuditRequest.query },
  responses: {
    200: { description: 'Page', content: { 'application/json': { schema: AuditList } } },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});

export function auditRoutes(r: RoleRouters, c: AuditController): void {
  r.admin.get('/audit-log', validate(ListAuditRequest), c.list);
}
