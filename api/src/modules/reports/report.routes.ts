import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { ReportController } from './report.controller.js';
import { Dashboard, Profitability } from './report.dto.js';

const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } });

registry.registerPath({
  method: 'get',
  path: '/admin/dashboard',
  tags: ['Admin'],
  summary: 'KPIs and queues',
  responses: { 200: { description: 'Dashboard', ...json(Dashboard) }, ...errorResponses('FORBIDDEN') },
});
registry.registerPath({
  method: 'get',
  path: '/admin/reports/profitability',
  tags: ['Admin'],
  summary: 'Per-class money view',
  responses: {
    200: { description: 'Profitability', ...json(Profitability) },
    ...errorResponses('FORBIDDEN'),
  },
});

export function reportRoutes(r: RoleRouters, c: ReportController): void {
  r.admin.get('/dashboard', c.dashboard);
  r.admin.get('/reports/profitability', c.profitability);
}
