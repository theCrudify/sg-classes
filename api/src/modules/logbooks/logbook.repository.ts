import { Prisma } from '../../generated/prisma/client.js';
import type { Tx } from '../../core/db/Database.js';
import { LOGBOOK_STATUS, type LogbookStatus, type ReviewAction } from '../../core/codes.generated.js';
import type { Cursor } from '../../core/http/pagination.js';
import { likePattern, limitOffset, orderBy } from '../../core/db/listSql.js';
import { type ListQuery } from '../../core/http/listing.js';
import type { ADMIN_LOGBOOK_SORTS, TUTOR_LOGBOOK_SORTS, TutorLogbookNext } from './logbook.dto.js';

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

export interface TutorLogbookListRow {
  class_id: string;
  class_name: string;
  month: Date;
  status: LogbookStatus;
  lessons: number;
  written: number;
  missing_ended: number;
  can_edit: boolean;
  can_submit: boolean;
  next: TutorLogbookNext;
  total_count: number;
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
  /** The admin's review table: searched, sorted and paged in SQL. */
  search(
    q: ListQuery<(typeof ADMIN_LOGBOOK_SORTS)[number]> & { status?: LogbookStatus | undefined },
  ): Promise<(LogbookRow & { total_count: number })[]>;
  /** One row per (class, month) of the tutor's classes with lessons or a logbook, with the next step. */
  tutorList(
    tutorId: string,
    now: Date,
    q: ListQuery<(typeof TUTOR_LOGBOOK_SORTS)[number]>,
  ): Promise<TutorLogbookListRow[]>;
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

  search(q: ListQuery<(typeof ADMIN_LOGBOOK_SORTS)[number]> & { status?: LogbookStatus | undefined }) {
    const like = likePattern(q.q);
    const sorts = {
      class: Prisma.sql`lower(c.name)`,
      month: Prisma.sql`b.month`,
      tutor: Prisma.sql`lower(t.full_name)`,
      entries: Prisma.sql`entry_count`,
      status: Prisma.sql`s.sort_order`,
      createdAt: Prisma.sql`b.created_at`,
    };
    return this.db.$queryRaw<(LogbookRow & { total_count: number })[]>`
      ${Prisma.raw(SELECT.replace('from app.logbooks b', ', count(*) over()::int as total_count from app.logbooks b'))}
      where (${q.status ?? null}::text is null or b.status = ${q.status ?? null})
        and (${like}::text is null or c.name ilike ${like} or t.full_name ilike ${like}
             or to_char(b.month, 'YYYY-MM') ilike ${like}
             or s.code ilike ${like} or s.label_en ilike ${like} or s.label_id ilike ${like})
      ${orderBy(sorts, q, Prisma.sql`b.id`)}
      ${limitOffset(q)}`;
  }

  // Mirrors LogbookService.tutorMonth for the class's tutor: canEdit, the missing lessons and Submit.
  tutorList(tutorId: string, now: Date, q: ListQuery<(typeof TUTOR_LOGBOOK_SORTS)[number]>) {
    const like = likePattern(q.q);
    const sorts = {
      todo: Prisma.sql`(x.next in ('fix', 'write', 'submit'), x.month)`,
      class: Prisma.sql`lower(x.class_name)`,
      month: Prisma.sql`x.month`,
      entries: Prisma.sql`x.written`,
      status: Prisma.sql`x.status_order`,
    };
    return this.db.$queryRaw<TutorLogbookListRow[]>`
      with lesson_months as (
        select l.class_id, l.month, count(*)::int as lessons, count(e.id)::int as written,
               count(*) filter (where l.ends_at <= ${now} and e.id is null)::int as missing_ended,
               count(*) filter (where l.ends_at > ${now} or e.id is null)::int as missing
        from app.lessons l
        join app.classes c on c.id = l.class_id and c.tutor_id = ${tutorId}::uuid
        left join app.logbook_entries e on e.lesson_id = l.id
        where l.is_active
        group by l.class_id, l.month
      ),
      keys as (
        select class_id, month from lesson_months
        union
        select b.class_id, b.month from app.logbooks b
        join app.classes c on c.id = b.class_id and c.tutor_id = ${tutorId}::uuid
      ),
      base as (
        select k.class_id, c.name as class_name, k.month, s.code as status, s.sort_order as status_order,
               s.label_en, s.label_id, coalesce(m.lessons, 0) as lessons, coalesce(m.written, 0) as written,
               coalesce(m.missing_ended, 0) as missing_ended,
               b.id is null or s.tutor_can_edit as can_edit,
               b.id is not null and s.tutor_can_edit and app.wib_month(${now}) > k.month
                 and coalesce(m.missing, 0) = 0 as can_submit
        from keys k
        join app.classes c on c.id = k.class_id
        left join lesson_months m on m.class_id = k.class_id and m.month = k.month
        left join app.logbooks b on b.class_id = k.class_id and b.month = k.month
        join app.logbook_statuses s on s.code = coalesce(b.status, ${LOGBOOK_STATUS.draft})
      ),
      x as (
        select base.*,
               case when status = ${LOGBOOK_STATUS.changes_requested} and can_edit then 'fix'
                    when can_edit and missing_ended > 0 then 'write'
                    when can_submit then 'submit'
                    when can_edit then 'wait'
                    else 'view' end as next
        from base
      )
      select x.class_id, x.class_name, x.month, x.status, x.lessons, x.written, x.missing_ended, x.can_edit,
             x.can_submit, x.next, count(*) over()::int as total_count
      from x
      where (${like}::text is null or x.class_name ilike ${like}
             or x.status ilike ${like} or x.label_en ilike ${like} or x.label_id ilike ${like})
      ${orderBy(sorts, q, Prisma.sql`lower(x.class_name), x.class_id, x.month`)}
      ${limitOffset(q)}`;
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
