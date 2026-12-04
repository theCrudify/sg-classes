import { z } from 'zod';
import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import { EarningsPreview } from '../earnings/earnings.dto.js';
import type { LogbookController } from './logbook.controller.js';
import {
  ListLogbooksRequest,
  LogbookDetail,
  LogbookIdRequest,
  LogbookList,
  LogbookSummary,
  RequestChangesRequest,
  StudentClassLogbooksRequest,
  StudentLogbook,
  StudentLogbookList,
  TutorLogbook,
  TutorLogbookList,
  TutorLogbookListRequest,
  TutorLogbookRequest,
  UpsertEntryRequest,
} from './logbook.dto.js';

const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } });
const ApproveResult = z
  .object({ logbook: LogbookSummary, earnings: EarningsPreview })
  .meta({ id: 'ApproveResult' });

registry.registerPath({
  method: 'get',
  path: '/tutor/logbooks',
  tags: ['Tutor'],
  summary: 'Logbooks of my classes per month with the next step; searched, sorted and paged',
  request: { query: TutorLogbookListRequest.query },
  responses: {
    200: { description: 'Page', ...json(TutorLogbookList) },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/tutor/classes/{classId}/logbooks/{month}',
  tags: ['Tutor'],
  summary: 'Logbook month view: lessons needing entries, review notes, submit status',
  request: { params: TutorLogbookRequest.params },
  responses: {
    200: { description: 'Logbook', ...json(TutorLogbook) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});
registry.registerPath({
  method: 'put',
  path: '/tutor/lessons/{id}/entry',
  tags: ['Tutor'],
  summary: 'Write or update the entry of an ended lesson',
  request: { params: UpsertEntryRequest.params, body: json(UpsertEntryRequest.body) },
  responses: {
    200: { description: 'Logbook', ...json(TutorLogbook) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'LESSON_NOT_ENDED', 'LOGBOOK_LOCKED'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/tutor/logbooks/{id}/submit',
  tags: ['Tutor'],
  summary: 'Finalise and submit the month',
  request: { params: LogbookIdRequest.params },
  responses: {
    200: { description: 'Logbook', ...json(LogbookSummary) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'MONTH_NOT_ENDED', 'LOGBOOK_INCOMPLETE', 'LOGBOOK_LOCKED'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/admin/logbooks',
  tags: ['Admin'],
  summary: 'Review queue',
  request: { query: ListLogbooksRequest.query },
  responses: {
    200: { description: 'Page', ...json(LogbookList) },
    ...errorResponses('FORBIDDEN', 'VALIDATION_FAILED'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/admin/logbooks/{id}',
  tags: ['Admin'],
  summary: 'Logbook with entries per lesson and reviews',
  request: { params: LogbookIdRequest.params },
  responses: {
    200: { description: 'Logbook', ...json(LogbookDetail) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/admin/logbooks/{id}/earnings-preview',
  tags: ['Admin'],
  summary: 'Earnings lines and total; the same function approval posts',
  request: { params: LogbookIdRequest.params },
  responses: {
    200: { description: 'Preview', ...json(EarningsPreview) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/admin/logbooks/{id}/approve',
  tags: ['Admin'],
  summary: 'Approve and post earnings once per lesson',
  request: { params: LogbookIdRequest.params },
  responses: {
    200: { description: 'Approved', ...json(ApproveResult) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'ALREADY_APPROVED', 'LOGBOOK_NOT_SUBMITTED'),
  },
});
registry.registerPath({
  method: 'post',
  path: '/admin/logbooks/{id}/request-changes',
  tags: ['Admin'],
  summary: 'Send back with a note and optional notes per entry',
  request: { params: RequestChangesRequest.params, body: json(RequestChangesRequest.body) },
  responses: {
    200: { description: 'Logbook', ...json(LogbookSummary) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'LOGBOOK_NOT_SUBMITTED'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/student/classes/{classId}/logbooks',
  tags: ['Student'],
  summary: 'Approved logbooks by month',
  request: { params: StudentClassLogbooksRequest.params },
  responses: {
    200: { description: 'Logbooks', ...json(StudentLogbookList) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/student/logbooks/{id}',
  tags: ['Student'],
  summary: 'One approved logbook with entries',
  request: { params: LogbookIdRequest.params },
  responses: {
    200: { description: 'Logbook', ...json(StudentLogbook) },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND'),
  },
});

export function logbookRoutes(r: RoleRouters, c: LogbookController): void {
  r.tutor.get('/logbooks', validate(TutorLogbookListRequest), c.tutorList);
  r.tutor.get('/classes/:classId/logbooks/:month', validate(TutorLogbookRequest), c.tutorMonth);
  r.tutor.put('/lessons/:id/entry', validate(UpsertEntryRequest), c.upsertEntry);
  r.tutor.post('/logbooks/:id/submit', validate(LogbookIdRequest), c.submit);
  r.admin.get('/logbooks', validate(ListLogbooksRequest), c.list);
  r.admin.get('/logbooks/:id', validate(LogbookIdRequest), c.detail);
  r.admin.get('/logbooks/:id/earnings-preview', validate(LogbookIdRequest), c.preview);
  r.admin.post('/logbooks/:id/approve', validate(LogbookIdRequest), c.approve);
  r.admin.post('/logbooks/:id/request-changes', validate(RequestChangesRequest), c.requestChanges);
  r.student.get('/classes/:classId/logbooks', validate(StudentClassLogbooksRequest), c.studentList);
  r.student.get('/logbooks/:id', validate(LogbookIdRequest), c.studentDetail);
}
