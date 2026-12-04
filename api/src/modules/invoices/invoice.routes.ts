import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { InvoiceController } from './invoice.controller.js';
import {
  AdminInvoice,
  AdminInvoiceList,
  ClaimRequest,
  CreditBalance,
  ListAdminInvoicesRequest,
  ListStudentInvoicesRequest,
  MarkPaidRequest,
  ReasonRequest,
  StudentInvoice,
  StudentInvoicePage,
} from './invoice.dto.js';

const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } });

registry.registerPath({
  method: 'get',
  path: '/student/invoices',
  tags: ['Student'],
  summary: 'Own invoices',
  request: { query: ListStudentInvoicesRequest.query },
  responses: { 200: { description: 'Page', ...json(StudentInvoicePage) }, ...errorResponses('FORBIDDEN') },
});
registry.registerPath({
  method: 'post',
  path: '/student/invoices/{id}/claim',
  tags: ['Student'],
  summary: "I've paid (adds the invoice to the admin's verification queue)",
  request: { params: ClaimRequest.params, body: json(ClaimRequest.body) },
  responses: {
    200: { description: 'Invoice', ...json(StudentInvoice) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'INVOICE_NOT_UNPAID'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/admin/invoices',
  tags: ['Admin'],
  summary: 'Invoices by status and claim, searched, sorted and paged',
  request: { query: ListAdminInvoicesRequest.query },
  responses: {
    200: { description: 'Page', ...json(AdminInvoiceList) },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/admin/invoices/{id}/mark-paid',
  tags: ['Admin'],
  summary: 'Mark paid (simulated payment)',
  request: { params: MarkPaidRequest.params, body: json(MarkPaidRequest.body) },
  responses: {
    200: { description: 'Invoice', ...json(AdminInvoice) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'INVOICE_NOT_UNPAID', 'CAPACITY_FULL'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/admin/invoices/{id}/revert-payment',
  tags: ['Admin'],
  summary: 'Revert a payment whose hours are unused',
  request: { params: ReasonRequest.params, body: json(ReasonRequest.body) },
  responses: {
    200: { description: 'Invoice', ...json(AdminInvoice) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'INVOICE_NOT_PAID', 'PAYMENT_ALREADY_CONSUMED'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/admin/invoices/{id}/void',
  tags: ['Admin'],
  summary: 'Void an unpaid invoice',
  request: { params: ReasonRequest.params, body: json(ReasonRequest.body) },
  responses: {
    200: { description: 'Invoice', ...json(AdminInvoice) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'INVOICE_NOT_UNPAID'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/student/credit',
  tags: ['Student'],
  summary: 'Account credit available for the next invoice',
  responses: { 200: { description: 'Balance', ...json(CreditBalance) }, ...errorResponses('FORBIDDEN') },
});

export function invoiceRoutes(r: RoleRouters, c: InvoiceController): void {
  r.student.get('/invoices', validate(ListStudentInvoicesRequest), c.studentList);
  r.student.get('/credit', c.credit);
  r.student.post('/invoices/:id/claim', validate(ClaimRequest), c.claim);
  r.admin.get('/invoices', validate(ListAdminInvoicesRequest), c.adminList);
  r.admin.post('/invoices/:id/mark-paid', validate(MarkPaidRequest), c.markPaid);
  r.admin.post('/invoices/:id/revert-payment', validate(ReasonRequest), c.revert);
  r.admin.post('/invoices/:id/void', validate(ReasonRequest), c.void);
}
