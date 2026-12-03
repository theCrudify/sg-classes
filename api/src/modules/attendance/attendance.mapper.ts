import type { RosterMarkRow } from './attendance.repository.js';
import type { AttendanceMarkDto } from './attendance.dto.js';

export function toMarks(rows: RosterMarkRow[], lessonId: string): AttendanceMarkDto[] {
  return rows
    .filter((r) => r.lesson_id === lessonId)
    .map((r) => ({
      enrollmentId: r.enrollment_id,
      studentName: r.student_name,
      present: r.present,
      note: r.note,
    }));
}
