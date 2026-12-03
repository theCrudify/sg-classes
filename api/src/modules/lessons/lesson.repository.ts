import type { Tx } from '../../core/db/Database.js';
import { LEDGER_KIND, type LessonStatus } from '../../core/codes.generated.js';

export interface LessonRow {
  id: string;
  class_id: string;
  class_name: string;
  tutor_id: string;
  tutor_name: string;
  starts_at: Date;
  ends_at: Date;
  month: Date;
  tutor_rate_snapshot: bigint;
  status: LessonStatus;
  is_active: boolean;
  status_reason: string | null;
  has_entry: boolean;
}

export interface LessonFilter {
  classId?: string;
  tutorId?: string;
  from?: Date;
  to?: Date;
  /** Only lessons that start at or before this instant (students out of hours see no upcoming lessons). */
  startsBefore?: Date;
  /** The WIB month key (first day), as stored on lessons.month. */
  month?: Date;
  onlyActive?: boolean;
}

export interface LessonKey {
  startsAt: Date;
  id: string;
}

export interface LessonChange {
  status?: LessonStatus;
  status_reason?: string | null;
  starts_at?: Date;
  ends_at?: Date;
  tutor_id?: string;
}

export interface ILessonRepository {
  list(filter: LessonFilter, after: LessonKey | undefined, take: number): Promise<LessonRow[]>;
  find(id: string): Promise<LessonRow | null>;
  lock(id: string): Promise<LessonRow | null>;
  insert(input: {
    classId: string;
    tutorId: string;
    startsAt: Date;
    endsAt: Date;
    rate: bigint;
    createdBy: string;
  }): Promise<string>;
  update(id: string, change: LessonChange): Promise<void>;
  /** The tutor's active lesson overlapping [startsAt, endsAt), if any. Back-to-back is not an overlap. */
  findOverlap(tutorId: string, startsAt: Date, endsAt: Date, exceptId?: string): Promise<LessonRow | null>;
  /** D3 void: one reversal per debit of this lesson. Returns how many students were credited. */
  reverseDebits(lessonId: string, createdBy: string): Promise<number>;
  /** A void removes the lesson's draft entry; the trigger refuses it for an approved logbook. */
  removeEntry(lessonId: string): Promise<void>;
}

// One query for every lesson list: names joined, entry presence as EXISTS, never per row.
const SELECT = `
  select l.id, l.class_id, c.name as class_name, l.tutor_id, t.full_name as tutor_name, l.starts_at, l.ends_at,
         l.month, l.tutor_rate_snapshot, l.status, l.is_active, l.status_reason,
         exists (select 1 from app.logbook_entries le where le.lesson_id = l.id) as has_entry
  from app.lessons l
  join app.classes c on c.id = l.class_id
  join app.profiles t on t.id = l.tutor_id`;

export class LessonRepository implements ILessonRepository {
  constructor(private readonly db: Tx) {}

  list(f: LessonFilter, after: LessonKey | undefined, take: number): Promise<LessonRow[]> {
    return this.db.$queryRawUnsafe<LessonRow[]>(
      `${SELECT}
       where ($1::uuid is null or l.class_id = $1::uuid)
         and ($2::uuid is null or l.tutor_id = $2::uuid)
         and ($3::timestamptz is null or l.ends_at > $3::timestamptz)
         and ($4::timestamptz is null or l.starts_at < $4::timestamptz)
         and ($5::timestamptz is null or l.starts_at <= $5::timestamptz)
         and ($6::timestamptz is null or (l.starts_at, l.id) > ($6::timestamptz, $7::uuid))
         and ($9::date is null or l.month = $9::date)
         and ($10::boolean = false or l.is_active)
       order by l.starts_at, l.id
       limit $8`,
      f.classId ?? null,
      f.tutorId ?? null,
      f.from ?? null,
      f.to ?? null,
      f.startsBefore ?? null,
      after?.startsAt ?? null,
      after?.id ?? null,
      take,
      f.month ?? null,
      f.onlyActive ?? false,
    );
  }

  async find(id: string): Promise<LessonRow | null> {
    const rows = await this.db.$queryRawUnsafe<LessonRow[]>(`${SELECT} where l.id = $1::uuid`, id);
    return rows[0] ?? null;
  }

  async lock(id: string): Promise<LessonRow | null> {
    const rows = await this.db.$queryRaw<
      { id: string }[]
    >`select id from app.lessons where id = ${id}::uuid for update`;
    return rows[0] ? this.find(id) : null;
  }

  async insert(i: {
    classId: string;
    tutorId: string;
    startsAt: Date;
    endsAt: Date;
    rate: bigint;
    createdBy: string;
  }) {
    const row = await this.db.lessons.create({
      // month is set from starts_at in WIB by the lessons_set_month trigger.
      data: {
        class_id: i.classId,
        tutor_id: i.tutorId,
        starts_at: i.startsAt,
        ends_at: i.endsAt,
        month: i.startsAt,
        tutor_rate_snapshot: i.rate,
        created_by: i.createdBy,
      },
      select: { id: true },
    });
    return row.id;
  }

  async update(id: string, change: LessonChange): Promise<void> {
    await this.db.lessons.update({ where: { id }, data: change });
  }

  async findOverlap(
    tutorId: string,
    startsAt: Date,
    endsAt: Date,
    exceptId?: string,
  ): Promise<LessonRow | null> {
    const rows = await this.db.$queryRawUnsafe<LessonRow[]>(
      `${SELECT}
       where l.tutor_id = $1::uuid and l.is_active and ($4::uuid is null or l.id <> $4::uuid)
         and tstzrange(l.starts_at, l.ends_at, '[)') && tstzrange($2::timestamptz, $3::timestamptz, '[)')
       order by l.starts_at limit 1`,
      tutorId,
      startsAt,
      endsAt,
      exceptId ?? null,
    );
    return rows[0] ?? null;
  }

  reverseDebits(lessonId: string, createdBy: string): Promise<number> {
    return this.db.$executeRaw`
      insert into app.hour_ledger (enrollment_id, kind, delta_minutes, rate_snapshot, lesson_id, note, created_by)
      select h.enrollment_id, ${LEDGER_KIND.lesson_reversal}, -h.delta_minutes, h.rate_snapshot, h.lesson_id,
             'Lesson voided', ${createdBy}::uuid
      from app.hour_ledger h
      where h.lesson_id = ${lessonId}::uuid and h.kind = ${LEDGER_KIND.lesson}
      on conflict do nothing`;
  }

  async removeEntry(lessonId: string): Promise<void> {
    await this.db.logbook_entries.deleteMany({ where: { lesson_id: lessonId } });
  }
}
