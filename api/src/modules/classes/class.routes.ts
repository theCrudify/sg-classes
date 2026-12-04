import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { ClassController } from './class.controller.js';
import {
  AdminClass,
  AdminClassList,
  AdminClassListRequest,
  ClassStudentList,
  ClassStudentsRequest,
  CatalogPage,
  ChangeImpact,
  CreateClassRequest,
  GetClassRequest,
  ListClassesRequest,
  TutorClassDetail,
  TutorClassPage,
  TutorClassRequest,
  TutorList,
  UpdateClassRequest,
} from './class.dto.js';

const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } });

registry.registerPath({
  method: 'get',
  path: '/student/catalog',
  tags: ['Student'],
  summary: 'Open classes (public fields only)',
  request: { query: ListClassesRequest.query },
  responses: { 200: { description: 'Page', ...json(CatalogPage) }, ...errorResponses('FORBIDDEN') },
});
registry.registerPath({
  method: 'get',
  path: '/admin/classes',
  tags: ['Admin'],
  summary: 'All classes with seats',
  request: { query: AdminClassListRequest.query },
  responses: {
    200: { description: 'Page', ...json(AdminClassList) },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/admin/classes',
  tags: ['Admin'],
  summary: 'Create a class',
  request: { body: json(CreateClassRequest.body) },
  responses: { 201: { description: 'Created', ...json(AdminClass) }, ...errorResponses('FORBIDDEN') },
});
registry.registerPath({
  method: 'get',
  path: '/admin/classes/{id}',
  tags: ['Admin'],
  summary: 'Class detail',
  request: { params: GetClassRequest.params },
  responses: {
    200: { description: 'Class', ...json(AdminClass) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/admin/classes/{id}/students',
  tags: ['Admin'],
  summary: 'Students on a class with their status and hours left; searched, sorted and paged',
  request: { params: ClassStudentsRequest.params, query: ClassStudentsRequest.query },
  responses: {
    200: { description: 'Page', ...json(ClassStudentList) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'VALIDATION_FAILED'),
  },
});
registry.registerPath({
  method: 'patch',
  path: '/admin/classes/{id}',
  tags: ['Admin'],
  summary: 'Edit or archive a class (D2, D8)',
  request: { params: UpdateClassRequest.params, body: json(UpdateClassRequest.body) },
  responses: {
    200: { description: 'Class', ...json(AdminClass) },
    ...errorResponses(
      'FORBIDDEN',
      'NOT_FOUND',
      'CAPACITY_BELOW_ENROLLED',
      'TUTOR_SCHEDULE_CONFLICT',
      'CLASS_NOT_ARCHIVABLE',
    ),
  },
});
registry.registerPath({
  method: 'post',
  path: '/admin/classes/{id}/preview-change',
  tags: ['Admin'],
  summary: 'Impact of an edit before saving',
  request: { params: UpdateClassRequest.params, body: json(UpdateClassRequest.body) },
  responses: {
    200: { description: 'Impact', ...json(ChangeImpact) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/admin/tutors',
  tags: ['Admin'],
  summary: 'Tutors for assignment',
  responses: { 200: { description: 'Tutors', ...json(TutorList) }, ...errorResponses('FORBIDDEN') },
});

registry.registerPath({
  method: 'get',
  path: '/tutor/classes',
  tags: ['Tutor'],
  summary: 'Assigned classes with the tutor rate',
  request: { query: ListClassesRequest.query },
  responses: { 200: { description: 'Page', ...json(TutorClassPage) }, ...errorResponses('FORBIDDEN') },
});
registry.registerPath({
  method: 'get',
  path: '/tutor/classes/{classId}',
  tags: ['Tutor'],
  summary: 'Class detail and roster names',
  request: { params: TutorClassRequest.params },
  responses: {
    200: { description: 'Class', ...json(TutorClassDetail) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});

export function classRoutes(r: RoleRouters, c: ClassController): void {
  r.student.get('/catalog', validate(ListClassesRequest), c.catalog);
  r.admin.get('/classes', validate(AdminClassListRequest), c.list);
  r.admin.post('/classes', validate(CreateClassRequest), c.create);
  r.admin.get('/classes/:id', validate(GetClassRequest), c.get);
  r.admin.get('/classes/:id/students', validate(ClassStudentsRequest), c.students);
  r.admin.patch('/classes/:id', validate(UpdateClassRequest), c.update);
  r.admin.post('/classes/:id/preview-change', validate(UpdateClassRequest), c.previewChange);
  r.admin.get('/tutors', c.tutors);
  r.tutor.get('/classes', validate(ListClassesRequest), c.tutorClasses);
  r.tutor.get('/classes/:classId', validate(TutorClassRequest), c.tutorClass);
}
