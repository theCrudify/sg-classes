import { Prisma } from '../../generated/prisma/client.js';
import { likePattern, limitOffset, orderBy } from '../../core/db/listSql.js';
import { type ListQuery } from '../../core/http/listing.js';
import type { ADMIN_CLASS_SORTS, CLASS_STUDENT_SORTS } from './class.dto.js';
import type { Tx } from '../../core/db/Database.js';
import type { Cursor } from '../../core/http/pagination.js';
import { ROLE } from '../../core/codes.generated.js';

export interface ClassRow {
  id: string;
  name: string;
  description: string;
  tutor_id: string;
  tutor_name: string;
  capacity: number;
  package_hours: number;
  status: string;
  accepts_enrollment: boolean;
  student_rate: bigint;
  tutor_rate: bigint;
  seats_taken: number;
  created_at: Date;
  updated_at: Date;
}

export interface NewClass {
  name: string;
  description: string;
  tutorId: string;
  capacity: number;
  packageHours: number;
  studentRate: number;
  tutorRate: number;
}

export interface ClassFields {
  name?: string;
  description?: string;
  tutor_id?: string;
  capacity?: number;
  package_hours?: number;
  status?: string;
}

export interface LessonClash {
  lesson_id: string;
  starts_at: Date;
  ends_at: Date;
  clashing_lesson_id: string;
  clashing_class_name: string;
  clashing_starts_at: Date;
  clashing_ends_at: Date;
}

export interface RosterRow {
  student_id: string;
  full_name: string;
  status: string;
  balance_minutes: number;
}

export interface ClassStudentRow {
  enrollment_id: string;
  student_id: string;
  full_name: string;
  email: string;
  status: string;
  activated_at: Date | null;
  balance_minutes: number;
}

export interface IClassRepository {
  /** The admin's table: searched by class or tutor name, sorted and paged in SQL. */
  search(q: ListQuery<(typeof ADMIN_CLASS_SORTS)[number]>): Promise<(ClassRow & { total_count: number })[]>;
  list(
    filter: { onlyOpen: boolean; tutorId?: string },
    cursor: Cursor | undefined,
    take: number,
  ): Promise<ClassRow[]>;
  /** Live students with hours left; tutors see names and hours, never money (A6 widened). */
  roster(classId: string): Promise<RosterRow[]>;
  /** Minutes of lessons still to be deducted (active, not settled), past or future. */
  unsettledMinutes(classId: string): Promise<number>;
  /** The admin's roster: live enrollments with hours left, searched by name or email, sorted and paged in SQL. */
  students(
    classId: string,
    q: ListQuery<(typeof CLASS_STUDENT_SORTS)[number]>,
  ): Promise<(ClassStudentRow & { total_count: number })[]>;
  findById(id: string): Promise<ClassRow | null>;
  /** Locks the class row; the capacity trigger takes the same lock, so enrollments serialise. */
  lock(id: string): Promise<ClassRow | null>;
  seatsTaken(id: string): Promise<number>;
  create(input: NewClass, actorId: string): Promise<string>;
  update(id: string, fields: ClassFields): Promise<void>;
  updateRates(id: string, rates: { studentRate: number; tutorRate: number }, actorId: string): Promise<void>;
  listTutors(): Promise<{ id: string; full_name: string }[]>;
  isTutor(profileId: string): Promise<boolean>;
  countInvoices(classId: string): Promise<number>;
  countFutureLessons(classId: string, now: Date): Promise<number>;
  countLiveEnrollments(classId: string): Promise<number>;
  tutorClashes(classId: string, tutorId: string, now: Date): Promise<LessonClash[]>;
  moveFutureLessons(classId: string, tutorId: string, now: Date): Promise<number>;
  repriceFutureLessons(classId: string, tutorRate: number, now: Date): Promise<number>;
}

export class ClassRepository implements IClassRepository {
  constructor(private readonly db: Tx) {}

  search(q: ListQuery<(typeof ADMIN_CLASS_SORTS)[number]>) {
    const like = likePattern(q.q);
    const sorts = {
      name: Prisma.sql`lower(c.name)`,
      tutor: Prisma.sql`lower(t.full_name)`,
      seats: Prisma.sql`seats.taken`,
      studentRate: Prisma.sql`r.student_rate`,
      tutorRate: Prisma.sql`r.tutor_rate`,
      status: Prisma.sql`s.sort_order`,
      createdAt: Prisma.sql`c.created_at`,
    };
    return this.db.$queryRaw<(ClassRow & { total_count: number })[]>`
      select c.id, c.name, c.description, c.tutor_id, t.full_name as tutor_name, c.capacity, c.package_hours,
             c.status, s.accepts_enrollment, r.student_rate, r.tutor_rate, seats.taken as seats_taken,
             c.created_at, c.updated_at, count(*) over()::int as total_count
      from app.classes c
      join app.class_statuses s on s.code = c.status
      join app.class_rates r on r.class_id = c.id
      join app.profiles t on t.id = c.tutor_id
      cross join lateral (
        select count(*)::int as taken from app.enrollments e
        where e.class_id = c.id and e.is_live and app.holds_seat(e.status, e.seat_held_until)
      ) seats
      where (${like}::text is null or c.name ilike ${like} or t.full_name ilike ${like})
      ${orderBy(sorts, q, Prisma.sql`c.id`)}
      ${limitOffset(q)}`;
  }

  // One query per list: seats are counted in a lateral subquery, never per row in code.
  async list(
    filter: { onlyOpen: boolean; tutorId?: string },
    cursor: Cursor | undefined,
    take: number,
  ): Promise<ClassRow[]> {
    return this.db.$queryRaw<ClassRow[]>`
      select c.id, c.name, c.description, c.tutor_id, t.full_name as tutor_name, c.capacity, c.package_hours,
             c.status, s.accepts_enrollment, r.student_rate, r.tutor_rate, seats.taken as seats_taken,
             c.created_at, c.updated_at
      from app.classes c
      join app.class_statuses s on s.code = c.status
      join app.class_rates r on r.class_id = c.id
      join app.profiles t on t.id = c.tutor_id
      cross join lateral (
        select count(*)::int as taken from app.enrollments e
        where e.class_id = c.id and e.is_live and app.holds_seat(e.status, e.seat_held_until)
      ) seats
      where (${filter.onlyOpen} = false or s.accepts_enrollment)
        and (${filter.tutorId ?? null}::uuid is null or c.tutor_id = ${filter.tutorId ?? null}::uuid)
        and (${cursor?.createdAt ?? null}::timestamptz is null
             or (c.created_at, c.id) < (${cursor?.createdAt ?? null}::timestamptz, ${cursor?.id ?? null}::uuid))
      order by c.created_at desc, c.id desc
      limit ${take}`;
  }

  roster(classId: string): Promise<RosterRow[]> {
    return this.db.$queryRaw<RosterRow[]>`
      select e.student_id, p.full_name, e.status,
             coalesce((select sum(h.delta_minutes) from app.hour_ledger h where h.enrollment_id = e.id), 0)::int as balance_minutes
      from app.enrollments e
      join app.profiles p on p.id = e.student_id
      where e.class_id = ${classId}::uuid and e.is_live
      order by p.full_name`;
  }

  async unsettledMinutes(classId: string): Promise<number> {
    const [row] = await this.db.$queryRaw<{ m: number }[]>`
      select coalesce(sum(extract(epoch from (ends_at - starts_at)) / 60), 0)::int as m
      from app.lessons
      where class_id = ${classId}::uuid and is_active and settled_at is null`;
    return row?.m ?? 0;
  }

  students(classId: string, q: ListQuery<(typeof CLASS_STUDENT_SORTS)[number]>) {
    const like = likePattern(q.q);
    const sorts = {
      name: Prisma.sql`lower(p.full_name)`,
      status: Prisma.sql`s.sort_order`,
      balance: Prisma.sql`balance_minutes`,
      activatedAt: Prisma.sql`e.activated_at`,
    };
    return this.db.$queryRaw<(ClassStudentRow & { total_count: number })[]>`
      select e.id as enrollment_id, e.student_id, p.full_name, p.email, e.status, e.activated_at,
             coalesce((select sum(h.delta_minutes) from app.hour_ledger h where h.enrollment_id = e.id), 0)::int as balance_minutes,
             count(*) over()::int as total_count
      from app.enrollments e
      join app.profiles p on p.id = e.student_id
      join app.enrollment_statuses s on s.code = e.status
      where e.class_id = ${classId}::uuid and e.is_live
        and (${like}::text is null or p.full_name ilike ${like} or p.email ilike ${like}
             or s.code ilike ${like} or s.label_en ilike ${like} or s.label_id ilike ${like})
      ${orderBy(sorts, q, Prisma.sql`e.id`)}
      ${limitOffset(q)}`;
  }

  async findById(id: string): Promise<ClassRow | null> {
    const rows = await this.db.$queryRaw<ClassRow[]>`
      select c.id, c.name, c.description, c.tutor_id, t.full_name as tutor_name, c.capacity, c.package_hours,
             c.status, s.accepts_enrollment, r.student_rate, r.tutor_rate,
             (select count(*)::int from app.enrollments e
              where e.class_id = c.id and e.is_live and app.holds_seat(e.status, e.seat_held_until)) as seats_taken,
             c.created_at, c.updated_at
      from app.classes c
      join app.class_statuses s on s.code = c.status
      join app.class_rates r on r.class_id = c.id
      join app.profiles t on t.id = c.tutor_id
      where c.id = ${id}::uuid`;
    return rows[0] ?? null;
  }

  async lock(id: string): Promise<ClassRow | null> {
    const rows = await this.db.$queryRaw<{ id: string }[]>`
      select id from app.classes where id = ${id}::uuid for update`;
    return rows[0] ? this.findById(id) : null;
  }

  async seatsTaken(id: string): Promise<number> {
    const [row] = await this.db.$queryRaw<{ n: number }[]>`
      select count(*)::int as n from app.enrollments e
      where e.class_id = ${id}::uuid and e.is_live and app.holds_seat(e.status, e.seat_held_until)`;
    return row?.n ?? 0;
  }

  async create(input: NewClass, actorId: string): Promise<string> {
    const created = await this.db.classes.create({
      data: {
        name: input.name,
        description: input.description,
        tutor_id: input.tutorId,
        capacity: input.capacity,
        package_hours: input.packageHours,
        class_packages: { create: { hours: input.packageHours } },
        class_rates: {
          create: {
            student_rate: BigInt(input.studentRate),
            tutor_rate: BigInt(input.tutorRate),
            updated_by: actorId,
          },
        },
      },
      select: { id: true },
    });
    return created.id;
  }

  async update(id: string, fields: ClassFields): Promise<void> {
    if (Object.keys(fields).length === 0) return;
    await this.db.classes.update({ where: { id }, data: fields });
  }

  async updateRates(
    id: string,
    rates: { studentRate: number; tutorRate: number },
    actorId: string,
  ): Promise<void> {
    await this.db.class_rates.update({
      where: { class_id: id },
      data: {
        student_rate: BigInt(rates.studentRate),
        tutor_rate: BigInt(rates.tutorRate),
        updated_by: actorId,
        updated_at: new Date(),
      },
    });
  }

  listTutors() {
    return this.db.$queryRaw<{ id: string; full_name: string }[]>`
      select p.id, p.full_name from app.profiles p where p.role = ${ROLE.tutor} order by p.full_name`;
  }

  async isTutor(profileId: string): Promise<boolean> {
    const [row] = await this.db.$queryRaw<{ ok: boolean }[]>`
      select exists (select 1 from app.profiles where id = ${profileId}::uuid and role = ${ROLE.tutor}) as ok`;
    return row?.ok ?? false;
  }

  countInvoices(classId: string): Promise<number> {
    return this.db.invoices.count({ where: { class_id: classId } });
  }

  countFutureLessons(classId: string, now: Date): Promise<number> {
    return this.db.lessons.count({ where: { class_id: classId, is_active: true, starts_at: { gt: now } } });
  }

  countLiveEnrollments(classId: string): Promise<number> {
    return this.db.enrollments.count({ where: { class_id: classId, is_live: true } });
  }

  /** The new tutor's active lessons that overlap this class's future lessons (D2). */
  tutorClashes(classId: string, tutorId: string, now: Date): Promise<LessonClash[]> {
    return this.db.$queryRaw<LessonClash[]>`
      select mine.id as lesson_id, mine.starts_at, mine.ends_at,
             theirs.id as clashing_lesson_id, oc.name as clashing_class_name,
             theirs.starts_at as clashing_starts_at, theirs.ends_at as clashing_ends_at
      from app.lessons mine
      join app.lessons theirs
        on theirs.tutor_id = ${tutorId}::uuid and theirs.is_active and theirs.class_id <> mine.class_id
       and tstzrange(theirs.starts_at, theirs.ends_at, '[)') && tstzrange(mine.starts_at, mine.ends_at, '[)')
      join app.classes oc on oc.id = theirs.class_id
      where mine.class_id = ${classId}::uuid and mine.is_active and mine.starts_at > ${now}
      order by mine.starts_at`;
  }

  async moveFutureLessons(classId: string, tutorId: string, now: Date): Promise<number> {
    const { count } = await this.db.lessons.updateMany({
      where: { class_id: classId, is_active: true, starts_at: { gt: now } },
      data: { tutor_id: tutorId },
    });
    return count;
  }

  async repriceFutureLessons(classId: string, tutorRate: number, now: Date): Promise<number> {
    const { count } = await this.db.lessons.updateMany({
      where: { class_id: classId, is_active: true, starts_at: { gt: now } },
      data: { tutor_rate_snapshot: BigInt(tutorRate) },
    });
    return count;
  }
}
