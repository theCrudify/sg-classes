import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { EarningsController } from './earnings.controller.js';
import {
  EarningsStatement,
  MonthQueryRequest,
  StatementLineList,
  StatementLinesRequest,
  TutorEarningsReport,
  TutorEarningsRequest,
} from './earnings.dto.js';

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
  path: '/tutor/earnings/lines',
  tags: ['Tutor'],
  summary: "The month's lessons with what each earns and where it stands",
  request: { query: StatementLinesRequest.query },
  responses: {
    200: { description: 'Page', ...json(StatementLineList) },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/admin/reports/tutor-earnings',
  tags: ['Admin'],
  summary: 'Approved earnings per tutor for a month',
  request: { query: TutorEarningsRequest.query },
  responses: {
    200: { description: 'Report', ...json(TutorEarningsReport) },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});

export function earningsRoutes(r: RoleRouters, c: EarningsController): void {
  r.tutor.get('/earnings', validate(MonthQueryRequest), c.statement);
  r.tutor.get('/earnings/lines', validate(StatementLinesRequest), c.lines);
  r.admin.get('/reports/tutor-earnings', validate(TutorEarningsRequest), c.byTutor);
}
