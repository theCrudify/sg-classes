import { z } from 'zod';
import { validate } from '../../core/middlewares/validate.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { RoleRouters } from '../../core/http/RoleRouters.js';
import type { RequestHandler } from 'express';
import type { AttendanceController } from './attendance.controller.js';
import {
  AttendanceMark,
  AttendanceReport,
  ClassAttendanceRequest,
  SaveAttendanceRequest,
} from './attendance.dto.js';

const json = <T>(schema: T) => ({ content: { 'application/json': { schema } } });

registry.registerPath({
  method: 'put',
  path: '/tutor/lessons/{id}/attendance',
  tags: ['Tutor'],
  summary: 'Present or absent per student, saved with the entry',
  request: { params: SaveAttendanceRequest.params, body: json(SaveAttendanceRequest.body) },
  responses: {
    200: {
      description: 'Marks',
      ...json(z.object({ items: z.array(AttendanceMark) }).meta({ id: 'AttendanceMarks' })),
    },
    ...errorResponses('FORBIDDEN', 'NOT_FOUND', 'LESSON_NOT_ENDED', 'LOGBOOK_LOCKED'),
  },
});
registry.registerPath({
  method: 'get',
  path: '/admin/classes/{id}/attendance',
  tags: ['Admin'],
  summary: 'Attendance report for a class',
  request: { params: ClassAttendanceRequest.params },
  responses: { 200: { description: 'Report', ...json(AttendanceReport) }, ...errorResponses('FORBIDDEN') },
});

export function attendanceRoutes(r: RoleRouters, c: AttendanceController, gate: RequestHandler): void {
  r.tutor.put('/lessons/:id/attendance', gate, validate(SaveAttendanceRequest), c.save);
  r.admin.get('/classes/:id/attendance', gate, validate(ClassAttendanceRequest), c.forClass);
}
