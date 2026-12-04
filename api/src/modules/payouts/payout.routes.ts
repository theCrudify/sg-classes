import { ROLE } from '../../core/codes.generated.js';
import { Router, type RequestHandler } from 'express';
import { validate } from '../../core/middlewares/validate.js';
import { requireRole } from '../../core/middlewares/requireRole.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { PayoutController } from './payout.controller.js';
import {
  GeneratePayoutsRequest,
  ListPayoutsRequest,
  ListTutorPayoutsRequest,
  MarkPayoutPaidRequest,
  Payout,
  PayoutIdRequest,
  PayoutList,
  PayoutListPage,
} from './payout.dto.js';

const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } });

registry.registerPath({
  method: 'get',
  path: '/admin/payouts',
  tags: ['Admin'],
  summary: 'Payouts by month, searched, sorted and paged',
  request: { query: ListPayoutsRequest.query },
  responses: {
    200: { description: 'Page', ...json(PayoutListPage) },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/admin/payouts',
  tags: ['Admin'],
  summary: "Generate a month's payouts",
  request: { body: json(GeneratePayoutsRequest.body) },
  responses: {
    201: { description: 'Payouts', ...json(PayoutList) },
    ...errorResponses('FORBIDDEN', 'PAYOUT_MONTH_OPEN'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/admin/payouts/{id}/mark-paid',
  tags: ['Admin'],
  summary: 'Record the payout transfer',
  request: { params: MarkPayoutPaidRequest.params, body: json(MarkPayoutPaidRequest.body) },
  responses: { 200: { description: 'Payout', ...json(Payout) }, ...errorResponses('FORBIDDEN', 'NOT_FOUND') },
});
registry.registerPath({
  method: 'get',
  path: '/tutor/payouts',
  tags: ['Tutor'],
  summary: 'Own payouts, searched, sorted and paged',
  request: { query: ListTutorPayoutsRequest.query },
  responses: {
    200: { description: 'Page', ...json(PayoutListPage) },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/payouts/{id}/slip.pdf',
  tags: ['Tutor', 'Admin'],
  summary: 'PDF payslip; a tutor gets only their own',
  request: { params: PayoutIdRequest.params },
  responses: {
    200: {
      description: 'PDF',
      content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } },
    },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});

export function payoutRoutes(r: RoleRouters, c: PayoutController, gate: RequestHandler): Router {
  r.admin.get('/payouts', gate, validate(ListPayoutsRequest), c.adminList);
  r.admin.post('/payouts', gate, validate(GeneratePayoutsRequest), c.generate);
  r.admin.post('/payouts/:id/mark-paid', gate, validate(MarkPayoutPaidRequest), c.markPaid);
  r.tutor.get('/payouts', gate, validate(ListTutorPayoutsRequest), c.tutorList);
  const shared = Router();
  shared.get(
    '/payouts/:id/slip.pdf',
    gate,
    requireRole(ROLE.tutor, ROLE.admin),
    validate(PayoutIdRequest),
    c.slip,
  );
  return shared;
}
