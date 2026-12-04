import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { ReportController } from './report.controller.js';
import { validate } from '../../core/middlewares/validate.js';
import { Dashboard, Forecast, Profitability, ProfitabilityRequest, Trends } from './report.dto.js';
import type { RequestHandler } from 'express';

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
  request: { query: ProfitabilityRequest.query },
  responses: {
    200: { description: 'Profitability', ...json(Profitability) },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/admin/reports/forecast',
  tags: ['Admin'],
  summary: "Next month's forecast",
  responses: { 200: { description: 'Forecast', ...json(Forecast) }, ...errorResponses('FORBIDDEN') },
});
registry.registerPath({
  method: 'get',
  path: '/admin/reports/trends',
  tags: ['Admin'],
  summary: 'Monthly trends over trend_months',
  responses: { 200: { description: 'Trends', ...json(Trends) }, ...errorResponses('FORBIDDEN') },
});

export function reportRoutes(r: RoleRouters, c: ReportController, gate: RequestHandler): void {
  r.admin.get('/reports/forecast', gate, c.forecast);
  r.admin.get('/reports/trends', gate, c.trends);
  r.admin.get('/dashboard', c.dashboard);
  r.admin.get('/reports/profitability', validate(ProfitabilityRequest), c.profitability);
}
