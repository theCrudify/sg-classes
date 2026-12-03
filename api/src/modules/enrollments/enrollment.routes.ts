import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { EnrollmentController } from './enrollment.controller.js';
import { EnrollRequest, EnrollResponse } from './enrollment.dto.js';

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

export function enrollmentRoutes(r: RoleRouters, c: EnrollmentController): void {
  r.student.post('/enrollments', validate(EnrollRequest), c.enroll);
}
