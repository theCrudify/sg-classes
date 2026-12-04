import type { Tx } from '../../core/db/Database.js';
import { ENROLLMENT_STATUS, ROLE, type LedgerKind } from '../../core/codes.generated.js';
import { Prisma } from '../../generated/prisma/client.js';
import { afterCursor, type Cursor, NEWEST_FIRST } from '../../core/http/pagination.js';
import { likePattern, limitOffset, orderBy } from '../../core/db/listSql.js';
import { type ListQuery } from '../../core/http/listing.js';
import type { STUDENT_SORTS, StudentLedgerSort } from './ledger.dto.js';

export interface NewLedgerEntry {
  enrollmentId: string;
  kind: LedgerKind;
  deltaMinutes: number;
  rateSnapshot: bigint;
  invoiceId?: string;
  lessonId?: string;
  refundId?: string;
  posting?: number;
  note?: string;
  createdBy?: string;
}

export interface LedgerRow {
  id: string;
  kind: LedgerKind;
  delta_minutes: number;
  rate_snapshot: bigint;
  note: string | null;
  lesson_id: string | null;
  lesson_starts_at: Date | null;
  invoice_number: string | null;
  created_at: Date;
}

export interface StudentSummaryRow {
  id: string;
  full_name: string;
  email: string;
  created_at: Date;
  enrollments: {
    enrollmentId: string;
    classId: string;
    className: string;
    status: string;
    balanceMinutes: number;
  }[];
}

export interface ILedgerRepository {
  /** Balance = SUM(delta_minutes) over the append-only ledger (D1). */
  balance(enrollmentId: string): Promise<number>;
  insert(entry: NewLedgerEntry): Promise<void>;
  /** How many times this invoice has been paid (purchase rows), for the next posting number. */
  postings(invoiceId: string, kind: LedgerKind): Promise<number>;
  list(enrollmentId: string, cursor: Cursor | undefined, take: number): Promise<LedgerRow[]>;
  /** Ledger rows of one enrollment or one student, searched, sorted and paged in SQL. */
  search(
    filter: { enrollmentId?: string; studentId?: string },
    q: ListQuery<StudentLedgerSort>,
  ): Promise<(LedgerRow & { class_name: string; enrollment_id: string; total_count: number })[]>;
  /** Students with their hours per class, one query (admin's first pain point); `id` picks one. */
  searchStudents(
    q: ListQuery<(typeof STUDENT_SORTS)[number]> & { id?: string },
  ): Promise<(StudentSummaryRow & { total_count: number })[]>;
  /** Exhausted enrollments whose hours came back (a void) return to active. */
  reactivateRestored(): Promise<number>;
}

export class LedgerRepository implements ILedgerRepository {
  constructor(private readonly db: Tx) {}

  async balance(enrollmentId: string): Promise<number> {
    const agg = await this.db.hour_ledger.aggregate({
      where: { enrollment_id: enrollmentId },
      _sum: { delta_minutes: true },
    });
    return agg._sum.delta_minutes ?? 0;
  }

  async insert(e: NewLedgerEntry): Promise<void> {
    await this.db.hour_ledger.create({
      data: {
        enrollment_id: e.enrollmentId,
        kind: e.kind,
        delta_minutes: e.deltaMinutes,
        rate_snapshot: e.rateSnapshot,
        invoice_id: e.invoiceId ?? null,
        lesson_id: e.lessonId ?? null,
        refund_id: e.refundId ?? null,
        posting: e.posting ?? 1,
        note: e.note ?? null,
        created_by: e.createdBy ?? null,
      },
    });
  }

  postings(invoiceId: string, kind: LedgerKind): Promise<number> {
    return this.db.hour_ledger.count({ where: { invoice_id: invoiceId, kind } });
  }

  async list(enrollmentId: string, cursor: Cursor | undefined, take: number): Promise<LedgerRow[]> {
    const rows = await this.db.hour_ledger.findMany({
      where: { enrollment_id: enrollmentId, ...afterCursor(cursor) },
      orderBy: NEWEST_FIRST,
      take,
      select: {
        id: true,
        kind: true,
        delta_minutes: true,
        rate_snapshot: true,
        note: true,
        lesson_id: true,
        created_at: true,
        lessons: { select: { starts_at: true } },
        invoices: { select: { number: true } },
      },
    });
    return rows.map(({ lessons, invoices, ...r }) => ({
      ...r,
      kind: r.kind as LedgerKind,
      lesson_starts_at: lessons?.starts_at ?? null,
      invoice_number: invoices?.number ?? null,
    }));
  }

  search(filter: { enrollmentId?: string; studentId?: string }, q: ListQuery<StudentLedgerSort>) {
    const like = likePattern(q.q);
    const sorts = {
      createdAt: Prisma.sql`h.created_at`,
      when: Prisma.sql`coalesce(l.starts_at, h.created_at)`,
      kind: Prisma.sql`k.sort_order`,
      change: Prisma.sql`h.delta_minutes`,
      class: Prisma.sql`lower(c.name)`,
    };
    return this.db.$queryRaw<
      (LedgerRow & { class_name: string; enrollment_id: string; total_count: number })[]
    >`
      select h.id, h.enrollment_id, h.kind, h.delta_minutes, h.rate_snapshot, h.note, h.lesson_id,
             l.starts_at as lesson_starts_at, i.number as invoice_number, h.created_at, c.name as class_name,
             count(*) over()::int as total_count
      from app.hour_ledger h
      join app.enrollments e on e.id = h.enrollment_id
      join app.classes c on c.id = e.class_id
      join app.ledger_kinds k on k.code = h.kind
      left join app.lessons l on l.id = h.lesson_id
      left join app.invoices i on i.id = h.invoice_id
      where (${filter.enrollmentId ?? null}::uuid is null or h.enrollment_id = ${filter.enrollmentId ?? null}::uuid)
        and (${filter.studentId ?? null}::uuid is null or e.student_id = ${filter.studentId ?? null}::uuid)
        and (${like}::text is null or c.name ilike ${like} or i.number ilike ${like} or h.note ilike ${like}
             or k.label_en ilike ${like} or k.label_id ilike ${like})
      ${orderBy(sorts, q, Prisma.sql`h.id`)}
      ${limitOffset(q)}`;
  }

  searchStudents(q: ListQuery<(typeof STUDENT_SORTS)[number]> & { id?: string }) {
    const like = likePattern(q.q);
    const sorts = {
      name: Prisma.sql`lower(p.full_name)`,
      email: Prisma.sql`p.email`,
      createdAt: Prisma.sql`p.created_at`,
    };
    return this.db.$queryRaw<(StudentSummaryRow & { total_count: number })[]>`
      select p.id, p.full_name, p.email, p.created_at,
             coalesce((
               select json_agg(json_build_object(
                 'enrollmentId', e.id, 'classId', e.class_id, 'className', c.name, 'status', e.status,
                 'balanceMinutes', (select coalesce(sum(h.delta_minutes), 0) from app.hour_ledger h where h.enrollment_id = e.id))
                 order by e.created_at desc)
               from app.enrollments e join app.classes c on c.id = e.class_id
               where e.student_id = p.id), '[]'::json) as enrollments,
             count(*) over()::int as total_count
      from app.profiles p
      where p.role = ${ROLE.student}
        and (${q.id ?? null}::uuid is null or p.id = ${q.id ?? null}::uuid)
        and (${like}::text is null or p.full_name ilike ${like} or p.email ilike ${like}
             or exists (select 1 from app.enrollments e join app.classes c on c.id = e.class_id
                        where e.student_id = p.id and c.name ilike ${like}))
      ${orderBy(sorts, q, Prisma.sql`p.id`)}
      ${limitOffset(q)}`;
  }

  reactivateRestored(): Promise<number> {
    return this.db.$executeRaw`
      update app.enrollments e set status = ${ENROLLMENT_STATUS.active}, seat_held_until = null
      where e.status = ${ENROLLMENT_STATUS.exhausted}
        and (select coalesce(sum(h.delta_minutes), 0) from app.hour_ledger h where h.enrollment_id = e.id) > 0`;
  }
}
