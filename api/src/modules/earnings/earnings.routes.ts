import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { EarningsController } from './earnings.controller.js';
import { EarningsStatement, MonthQueryRequest, TutorEarningsReport } from './earnings.dto.js';

const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } });

registry.registerPath({
  method: 'get',
  path: '/tutor/earnings',
  tags: ['Tutor'],
  summary: 'Earnings statement for a month (default: this month in WIB)',
  request: { query: MonthQueryRequest.query },
  responses: {
    200: { description: 'Statement', ...json(EarningsStatement) },
    ...errorResponses('FORBIDDEN'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/admin/reports/tutor-earnings',
  tags: ['Admin'],
  summary: 'Approved earnings per tutor for a month',
  request: { query: MonthQueryRequest.query },
  responses: { 200: { description: 'Report', ...json(TutorEarningsReport) }, ...errorResponses('FORBIDDEN') },
});

export function earningsRoutes(r: RoleRouters, c: EarningsController): void {
  r.tutor.get('/earnings', validate(MonthQueryRequest), c.statement);
  r.admin.get('/reports/tutor-earnings', validate(MonthQueryRequest), c.byTutor);
}
