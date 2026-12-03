import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { EnrollmentController } from './enrollment.controller.js';
import {
  EnrollRequest,
  EnrollResponse,
  StudentClassDetail,
  StudentClassList,
  StudentClassRequest,
  TopUpRequest,
} from './enrollment.dto.js';
import { StudentInvoice } from '../invoices/invoice.dto.js';

registry.registerPath({
  method: 'post',
  path: '/student/enrollments',
  tags: ['Student'],
  summary: 'Enroll in a class; issues the initial invoice and holds the seat',
  request: { body: { content: { 'application/json': { schema: EnrollRequest.body } } } },
  responses: {
    201: {
      description: 'Enrollment and invoice',
      content: { 'application/json': { schema: EnrollResponse } },
    },
    ...errorResponses(
      'FORBIDDEN',
      'NOT_FOUND',
      'DUPLICATE_ENROLLMENT',
      'CAPACITY_FULL',
      'PACKAGE_NOT_OFFERED',
    ),
  },
});

registry.registerPath({
  method: 'get',
  path: '/student/classes',
  tags: ['Student'],
  summary: 'Paid classes with hours left and next lesson',
  responses: {
    200: { description: 'Classes', content: { 'application/json': { schema: StudentClassList } } },
    ...errorResponses('FORBIDDEN'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/student/classes/{classId}',
  tags: ['Student'],
  summary: 'Lessons and balance for a paid class',
  request: { params: StudentClassRequest.params },
  responses: {
    200: { description: 'Class', content: { 'application/json': { schema: StudentClassDetail } } },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});

registry.registerPath({
  method: 'post',
  path: '/student/enrollments/{id}/top-up',
  tags: ['Student'],
  summary: 'Top-up invoice for a chosen package',
  request: {
    params: TopUpRequest.params,
    body: { content: { 'application/json': { schema: TopUpRequest.body } } },
  },
  responses: {
    201: { description: 'Invoice', content: { 'application/json': { schema: StudentInvoice } } },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'PACKAGE_NOT_OFFERED', 'INVOICE_NOT_UNPAID'),
  },
});

export function enrollmentRoutes(r: RoleRouters, c: EnrollmentController): void {
  r.student.post('/enrollments', validate(EnrollRequest), c.enroll);
  r.student.post('/enrollments/:id/top-up', validate(TopUpRequest), c.topUp);
  r.student.get('/classes', c.myClasses);
  r.student.get('/classes/:classId', validate(StudentClassRequest), c.myClass);
}
