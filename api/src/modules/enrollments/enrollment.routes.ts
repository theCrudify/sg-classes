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
} from './enrollment.dto.js';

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
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'DUPLICATE_ENROLLMENT', 'CAPACITY_FULL'),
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

export function enrollmentRoutes(r: RoleRouters, c: EnrollmentController): void {
  r.student.post('/enrollments', validate(EnrollRequest), c.enroll);
  r.student.get('/classes', c.myClasses);
  r.student.get('/classes/:classId', validate(StudentClassRequest), c.myClass);
}
