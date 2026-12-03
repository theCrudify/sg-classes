import type { Tx } from '../../core/db/Database.js';
import type { LogbookStatus, ReviewAction } from '../../core/codes.generated.js';
import type { Cursor } from '../../core/http/pagination.js';

export interface LogbookRow {
  id: string;
  class_id: string;
  class_name: string;
  class_tutor_id: string;
  tutor_name: string;
  month: Date;
  status: LogbookStatus;
  tutor_can_edit: boolean;
  submitted_at: Date | null;
  approved_at: Date | null;
  created_at: Date;
  entry_count: number;
  lesson_count: number;
}

export interface EntryRow {
  id: string;
  lesson_id: string;
  author_id: string;
  author_name: string;
  topic: string;
  activities: string;
  observation: string;
  recommendation: string;
  updated_at: Date;
}

export interface ReviewRow {
  id: string;
  admin_name: string;
  action: ReviewAction;
  note: string | null;
  entry_notes: Record<string, string>;
  created_at: Date;
}

export interface MissingLesson {
  id: string;
  starts_at: Date;
  ends_at: Date;
  ended: boolean;
}

export interface EntryFields {
  topic: string;
  activities: string;
  observation: string;
  recommendation: string;
}

export interface LogbookFilter {
  status?: LogbookStatus;
  classId?: string;
  onlyVisibleToStudents?: boolean;
  monthFrom?: Date;
  monthTo?: Date;
}

export interface ILogbookRepository {
  find(id: string): Promise<LogbookRow | null>;
  findByClassMonth(classId: string, month: Date): Promise<LogbookRow | null>;
  lock(id: string): Promise<LogbookRow | null>;
  /** The (class, month) logbook, created as a draft on first entry (B5.5). */
  getOrCreate(classId: string, month: Date): Promise<string>;
  list(filter: LogbookFilter, cursor: Cursor | undefined, take: number): Promise<LogbookRow[]>;
  entries(logbookId: string): Promise<EntryRow[]>;
  upsertEntry(logbookId: string, lessonId: string, authorId: string, fields: EntryFields): Promise<void>;
  reviews(logbookId: string): Promise<ReviewRow[]>;
  setStatus(
    id: string,
    data: {
      status: LogbookStatus;
      submitted_at?: Date;
      submitted_by?: string;
      approved_at?: Date;
      approved_by?: string;
    },
  ): Promise<void>;
  addReview(r: {
    logbookId: string;
    adminId: string;
    action: ReviewAction;
    note: string | null;
    entryNotes: Record<string, string>;
  }): Promise<void>;
  /** Active lessons of the month that are upcoming or have no entry (LOGBOOK_INCOMPLETE details). */
  missing(classId: string, month: Date, now: Date): Promise<MissingLesson[]>;
}

const SELECT = `
  select b.id, b.class_id, c.name as class_name, c.tutor_id as class_tutor_id, t.full_name as tutor_name, b.month,
         b.status, s.tutor_can_edit, b.submitted_at, b.approved_at, b.created_at,
         (select count(*)::int from app.logbook_entries le where le.logbook_id = b.id) as entry_count,
         (select count(*)::int from app.lessons l where l.class_id = b.class_id and l.month = b.month and l.is_active) as lesson_count
  from app.logbooks b
  join app.logbook_statuses s on s.code = b.status
  join app.classes c on c.id = b.class_id
  join app.profiles t on t.id = c.tutor_id`;

export class LogbookRepository implements ILogbookRepository {
  constructor(private readonly db: Tx) {}

  async find(id: string): Promise<LogbookRow | null> {
    const rows = await this.db.$queryRawUnsafe<LogbookRow[]>(`${SELECT} where b.id = $1::uuid`, id);
    return rows[0] ?? null;
  }

  async findByClassMonth(classId: string, month: Date): Promise<LogbookRow | null> {
    const rows = await this.db.$queryRawUnsafe<LogbookRow[]>(
      `${SELECT} where b.class_id = $1::uuid and b.month = $2::date`,
      classId,
      month,
    );
    return rows[0] ?? null;
  }

  async lock(id: string): Promise<LogbookRow | null> {
    const rows = await this.db.$queryRaw<
      { id: string }[]
    >`select id from app.logbooks where id = ${id}::uuid for update`;
    return rows[0] ? this.find(id) : null;
  }

  async getOrCreate(classId: string, month: Date): Promise<string> {
    await this.db.$executeRaw`
      insert into app.logbooks (class_id, month) values (${classId}::uuid, ${month}::date) on conflict do nothing`;
    const row = await this.db.logbooks.findFirstOrThrow({
      where: { class_id: classId, month },
      select: { id: true },
    });
    return row.id;
  }

  list(f: LogbookFilter, cursor: Cursor | undefined, take: number): Promise<LogbookRow[]> {
    return this.db.$queryRawUnsafe<LogbookRow[]>(
      `${SELECT}
       where ($1::text is null or b.status = $1)
         and ($2::uuid is null or b.class_id = $2::uuid)
         and ($3::boolean = false or s.visible_to_students)
         and ($4::date is null or b.month >= $4::date)
         and ($5::date is null or b.month <= $5::date)
         and ($6::timestamptz is null or (b.created_at, b.id) < ($6::timestamptz, $7::uuid))
       order by b.created_at desc, b.id desc
       limit $8`,
      f.status ?? null,
      f.classId ?? null,
      f.onlyVisibleToStudents ?? false,
      f.monthFrom ?? null,
      f.monthTo ?? null,
      cursor?.createdAt ?? null,
      cursor?.id ?? null,
      take,
    );
  }

  async entries(logbookId: string): Promise<EntryRow[]> {
    const rows = await this.db.logbook_entries.findMany({
      where: { logbook_id: logbookId },
      orderBy: { lessons: { starts_at: 'asc' } },
      select: {
        id: true,
        lesson_id: true,
        author_id: true,
        topic: true,
        activities: true,
        observation: true,
        recommendation: true,
        updated_at: true,
        profiles: { select: { full_name: true } },
      },
    });
    return rows.map(({ profiles, ...r }) => ({ ...r, author_name: profiles.full_name }));
  }

  async upsertEntry(logbookId: string, lessonId: string, authorId: string, f: EntryFields): Promise<void> {
    await this.db.logbook_entries.upsert({
      where: { lesson_id: lessonId },
      create: { logbook_id: logbookId, lesson_id: lessonId, author_id: authorId, ...f },
      update: { ...f, author_id: authorId },
    });
  }

  async reviews(logbookId: string): Promise<ReviewRow[]> {
    const rows = await this.db.logbook_reviews.findMany({
      where: { logbook_id: logbookId },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        action: true,
        note: true,
        entry_notes: true,
        created_at: true,
        profiles: { select: { full_name: true } },
      },
    });
    return rows.map(({ profiles, ...r }) => ({
      ...r,
      action: r.action as ReviewAction,
      entry_notes: r.entry_notes as Record<string, string>,
      admin_name: profiles.full_name,
    }));
  }

  async setStatus(
    id: string,
    data: {
      status: LogbookStatus;
      submitted_at?: Date;
      submitted_by?: string;
      approved_at?: Date;
      approved_by?: string;
    },
  ): Promise<void> {
    await this.db.logbooks.update({ where: { id }, data });
  }

  async addReview(r: {
    logbookId: string;
    adminId: string;
    action: ReviewAction;
    note: string | null;
    entryNotes: Record<string, string>;
  }) {
    await this.db.logbook_reviews.create({
      data: {
        logbook_id: r.logbookId,
        admin_id: r.adminId,
        action: r.action,
        note: r.note,
        entry_notes: r.entryNotes,
      },
    });
  }

  missing(classId: string, month: Date, now: Date): Promise<MissingLesson[]> {
    return this.db.$queryRaw<MissingLesson[]>`
      select l.id, l.starts_at, l.ends_at, l.ends_at <= ${now} as ended
      from app.lessons l
      where l.class_id = ${classId}::uuid and l.month = ${month}::date and l.is_active
        and (l.ends_at > ${now} or not exists (select 1 from app.logbook_entries e where e.lesson_id = l.id))
      order by l.starts_at`;
  }
}
