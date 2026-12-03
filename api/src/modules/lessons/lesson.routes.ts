import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { LessonController } from './lesson.controller.js';
import {
  AdminLessonChangeRequest,
  LessonReasonRequest,
  RescheduleRequest,
  ListAdminLessonsRequest,
  ListTutorLessonsRequest,
  ScheduleLessonRequest,
  StaffLesson,
  StaffLessonPage,
} from './lesson.dto.js';

const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } });

registry.registerPath({
  method: 'get',
  path: '/tutor/lessons',
  tags: ['Tutor'],
  summary: 'Own lessons',
  request: { query: ListTutorLessonsRequest.query },
  responses: { 200: { description: 'Page', ...json(StaffLessonPage) }, ...errorResponses('FORBIDDEN') },
});
registry.registerPath({
  method: 'post',
  path: '/tutor/classes/{classId}/lessons',
  tags: ['Tutor'],
  summary: 'Schedule or backfill a lesson (times in WIB, sent with +07:00)',
  request: { params: ScheduleLessonRequest.params, body: json(ScheduleLessonRequest.body) },
  responses: {
    201: { description: 'Lesson', ...json(StaffLesson) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'INVALID_LESSON_TIME', 'LESSON_OVERLAP', 'LOGBOOK_LOCKED'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/tutor/lessons/{id}/cancel',
  tags: ['Tutor'],
  summary: 'Cancel before start',
  request: { params: LessonReasonRequest.params, body: json(LessonReasonRequest.body) },
  responses: {
    200: { description: 'Lesson', ...json(StaffLesson) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'LESSON_ALREADY_STARTED', 'LOGBOOK_LOCKED'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/admin/lessons',
  tags: ['Admin'],
  summary: 'Lessons by class and range',
  request: { query: ListAdminLessonsRequest.query },
  responses: { 200: { description: 'Page', ...json(StaffLessonPage) }, ...errorResponses('FORBIDDEN') },
});
registry.registerPath({
  method: 'post',
  path: '/admin/lessons/{id}/cancel',
  tags: ['Admin'],
  summary: 'Cancel before start',
  request: { params: LessonReasonRequest.params, body: json(LessonReasonRequest.body) },
  responses: {
    200: { description: 'Lesson', ...json(StaffLesson) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'LESSON_ALREADY_STARTED', 'LOGBOOK_LOCKED'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/admin/lessons/{id}/void',
  tags: ['Admin'],
  summary: 'Void after end: reverses debits and removes the draft entry',
  request: { params: LessonReasonRequest.params, body: json(LessonReasonRequest.body) },
  responses: {
    200: { description: 'Lesson', ...json(StaffLesson) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'LESSON_NOT_ENDED', 'LOGBOOK_LOCKED'),
  },
});

registry.registerPath({
  method: 'patch',
  path: '/tutor/lessons/{id}',
  tags: ['Tutor'],
  summary: 'Reschedule before start',
  request: { params: RescheduleRequest.params, body: json(RescheduleRequest.body) },
  responses: {
    200: { description: 'Lesson', ...json(StaffLesson) },
    ...errorResponses(
      'FORBIDDEN',
      'NOT_FOUND',
      'LESSON_OVERLAP',
      'LESSON_ALREADY_STARTED',
      'LOGBOOK_LOCKED',
      'INVALID_LESSON_TIME',
    ),
  },
});
registry.registerPath({
  method: 'patch',
  path: '/admin/lessons/{id}',
  tags: ['Admin'],
  summary: 'Reschedule, or assign a substitute tutor to one lesson',
  request: { params: AdminLessonChangeRequest.params, body: json(AdminLessonChangeRequest.body) },
  responses: {
    200: { description: 'Lesson', ...json(StaffLesson) },
    ...errorResponses(
      'FORBIDDEN',
      'NOT_FOUND',
      'LESSON_OVERLAP',
      'LESSON_ALREADY_STARTED',
      'LOGBOOK_LOCKED',
      'INVALID_LESSON_TIME',
    ),
  },
});

export function lessonRoutes(r: RoleRouters, c: LessonController): void {
  r.tutor.get('/lessons', validate(ListTutorLessonsRequest), c.tutorList);
  r.tutor.post('/classes/:classId/lessons', validate(ScheduleLessonRequest), c.schedule);
  r.tutor.post('/lessons/:id/cancel', validate(LessonReasonRequest), c.cancel);
  r.tutor.patch('/lessons/:id', validate(RescheduleRequest), c.reschedule);
  r.admin.patch('/lessons/:id', validate(AdminLessonChangeRequest), c.adminChange);
  r.admin.get('/lessons', validate(ListAdminLessonsRequest), c.adminList);
  r.admin.post('/lessons/:id/cancel', validate(LessonReasonRequest), c.cancel);
  r.admin.post('/lessons/:id/void', validate(LessonReasonRequest), c.void);
}
