import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { LedgerController } from './ledger.controller.js';
import {
  AdjustmentRequest,
  ClassLedgerRequest,
  LedgerList,
  LedgerPage,
  ListStudentsRequest,
  StudentIdRequest,
  StudentLedgerList,
  StudentLedgerRequest,
  StudentSummary,
  StudentSummaryList,
} from './ledger.dto.js';

const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } });

registry.registerPath({
  method: 'get',
  path: '/admin/students',
  tags: ['Admin'],
  summary: 'Students with hours left per class',
  request: { query: ListStudentsRequest.query },
  responses: {
    200: { description: 'Page', ...json(StudentSummaryList) },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/admin/students/{id}',
  tags: ['Admin'],
  summary: 'Student with hours per class',
  request: { params: StudentIdRequest.params },
  responses: {
    200: { description: 'Student', ...json(StudentSummary) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/admin/students/{id}/ledger',
  tags: ['Admin'],
  summary: 'Hour ledger of a student across classes',
  request: { params: StudentLedgerRequest.params, query: StudentLedgerRequest.query },
  responses: {
    200: { description: 'Page', ...json(StudentLedgerList) },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/student/classes/{classId}/ledger',
  tags: ['Student'],
  summary: 'Hour ledger of a paid class',
  request: { params: ClassLedgerRequest.params, query: ClassLedgerRequest.query },
  responses: {
    200: { description: 'Page', ...json(LedgerList) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'VALIDATION_FAILED'),
  },
});

registry.registerPath({
  method: 'post',
  path: '/admin/enrollments/{id}/adjustments',
  tags: ['Admin'],
  summary: 'Signed hour adjustment with a reason',
  request: { params: AdjustmentRequest.params, body: json(AdjustmentRequest.body) },
  responses: {
    201: { description: 'Latest ledger rows', ...json(LedgerPage) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'ADJUSTMENT_TOO_LARGE'),
  },
});

export function ledgerRoutes(r: RoleRouters, c: LedgerController): void {
  r.admin.get('/students', validate(ListStudentsRequest), c.students);
  r.admin.get('/students/:id', validate(StudentIdRequest), c.student);
  r.admin.get('/students/:id/ledger', validate(StudentLedgerRequest), c.studentLedger);
  r.admin.post('/enrollments/:id/adjustments', validate(AdjustmentRequest), c.adjust);
  r.student.get('/classes/:classId/ledger', validate(ClassLedgerRequest), c.classLedger);
}
