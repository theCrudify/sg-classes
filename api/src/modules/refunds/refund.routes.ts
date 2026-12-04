import type { RequestHandler } from 'express';
import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { RefundController } from './refund.controller.js';
import {
  AdminRefundList,
  CreateRefundRequest,
  ListAdminRefundsRequest,
  ListRefundsRequest,
  MarkRefundPaidRequest,
  Refund,
  RefundPage,
} from './refund.dto.js';

const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } });

registry.registerPath({
  method: 'get',
  path: '/admin/refunds',
  tags: ['Admin'],
  summary: 'Credit notes, searched, sorted and paged',
  request: { query: ListAdminRefundsRequest.query },
  responses: {
    200: { description: 'Page', ...json(AdminRefundList) },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/admin/enrollments/{id}/refunds',
  tags: ['Admin'],
  summary: 'Refund unused minutes as a credit note',
  request: { params: CreateRefundRequest.params, body: json(CreateRefundRequest.body) },
  responses: {
    201: { description: 'Credit note', ...json(Refund) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'REFUND_EXCEEDS_BALANCE'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/admin/refunds/{id}/mark-paid',
  tags: ['Admin'],
  summary: 'Record the refund transfer',
  request: { params: MarkRefundPaidRequest.params, body: json(MarkRefundPaidRequest.body) },
  responses: {
    200: { description: 'Credit note', ...json(Refund) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/student/refunds',
  tags: ['Student'],
  summary: 'Own credit notes',
  request: { query: ListRefundsRequest.query },
  responses: { 200: { description: 'Page', ...json(RefundPage) }, ...errorResponses('FORBIDDEN') },
});

export function refundRoutes(r: RoleRouters, c: RefundController, gate: RequestHandler): void {
  r.admin.get('/refunds', gate, validate(ListAdminRefundsRequest), c.adminList);
  r.admin.post('/enrollments/:id/refunds', gate, validate(CreateRefundRequest), c.create);
  r.admin.post('/refunds/:id/mark-paid', gate, validate(MarkRefundPaidRequest), c.markPaid);
  r.student.get('/refunds', gate, validate(ListRefundsRequest), c.studentList);
}
