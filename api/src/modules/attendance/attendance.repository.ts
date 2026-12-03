import type { Tx } from '../../core/db/Database.js';

export interface RosterMarkRow {
  lesson_id: string;
  enrollment_id: string;
  student_name: string;
  present: boolean | null;
  note: string | null;
}

export interface IAttendanceRepository {
  /** Students enrolled and activated when each lesson started, with any mark, in one query. */
  rosterFor(lessonIds: string[]): Promise<RosterMarkRow[]>;
  upsert(
    lessonId: string,
    records: { enrollmentId: string; present: boolean; note?: string }[],
    by: string,
  ): Promise<void>;
  /** lesson_id → present, for one enrollment (the student's own view). */
  forEnrollment(enrollmentId: string): Promise<Map<string, boolean>>;
}

export class AttendanceRepository implements IAttendanceRepository {
  constructor(private readonly db: Tx) {}

  rosterFor(lessonIds: string[]): Promise<RosterMarkRow[]> {
    if (lessonIds.length === 0) return Promise.resolve([]);
    return this.db.$queryRaw<RosterMarkRow[]>`
      select l.id as lesson_id, e.id as enrollment_id, p.full_name as student_name, a.present, a.note
      from app.lessons l
      join app.enrollments e on e.class_id = l.class_id and e.activated_at <= l.starts_at
                            and (e.ended_at is null or e.ended_at > l.starts_at)
      join app.profiles p on p.id = e.student_id
      left join app.attendance a on a.lesson_id = l.id and a.enrollment_id = e.id
      where l.id = any(${lessonIds}::uuid[])
      order by l.starts_at, p.full_name`;
  }

  async upsert(
    lessonId: string,
    records: { enrollmentId: string; present: boolean; note?: string }[],
    by: string,
  ) {
    for (const r of records) {
      await this.db.attendance.upsert({
        where: { lesson_id_enrollment_id: { lesson_id: lessonId, enrollment_id: r.enrollmentId } },
        create: {
          lesson_id: lessonId,
          enrollment_id: r.enrollmentId,
          present: r.present,
          note: r.note ?? null,
          recorded_by: by,
        },
        update: { present: r.present, note: r.note ?? null, recorded_by: by, updated_at: new Date() },
      });
    }
  }

  async forEnrollment(enrollmentId: string): Promise<Map<string, boolean>> {
    const rows = await this.db.attendance.findMany({
      where: { enrollment_id: enrollmentId },
      select: { lesson_id: true, present: true },
    });
    return new Map(rows.map((r) => [r.lesson_id, r.present]));
  }
}
