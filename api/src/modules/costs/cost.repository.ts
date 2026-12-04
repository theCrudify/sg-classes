import { Prisma } from '../../generated/prisma/client.js';
import type { Tx } from '../../core/db/Database.js';
import type { CostCategory } from '../../core/codes.generated.js';
import { likePattern, limitOffset, orderBy } from '../../core/db/listSql.js';
import { type ListQuery } from '../../core/http/listing.js';
import type { COST_SORTS } from './cost.dto.js';

export interface CostRow {
  id: string;
  class_id: string | null;
  class_name: string | null;
  month: Date;
  category: CostCategory;
  amount: bigint;
  note: string | null;
  created_at: Date;
}

export interface ICostRepository {
  /** One page of a month's (or every month's) costs, searched by class, note and category. */
  search(
    month: Date | undefined,
    q: ListQuery<(typeof COST_SORTS)[number]>,
  ): Promise<(CostRow & { total_count: number })[]>;
  insert(c: {
    classId: string | null;
    month: Date;
    category: CostCategory;
    amount: number;
    note: string | null;
    createdBy: string;
  }): Promise<string>;
  find(id: string): Promise<CostRow | null>;
  remove(id: string): Promise<boolean>;
}

const select = {
  id: true,
  class_id: true,
  month: true,
  category: true,
  amount: true,
  note: true,
  created_at: true,
  classes: { select: { name: true } },
} as const;

type Selected = Omit<CostRow, 'class_name'> & { classes: { name: string } | null };
const flatten = ({ classes, ...r }: Selected): CostRow => ({ ...r, class_name: classes?.name ?? null });

export class CostRepository implements ICostRepository {
  constructor(private readonly db: Tx) {}

  search(month: Date | undefined, q: ListQuery<(typeof COST_SORTS)[number]>) {
    const like = likePattern(q.q);
    // Newest entry first within a month, as before; id keeps pages from overlapping.
    const sorts = {
      month: Prisma.sql`c.month`,
      className: Prisma.sql`lower(k.name)`,
      category: Prisma.sql`cat.sort_order`,
      amount: Prisma.sql`c.amount`,
    };
    return this.db.$queryRaw<(CostRow & { total_count: number })[]>`
      select c.id, c.class_id, k.name as class_name, c.month, c.category, c.amount, c.note, c.created_at,
             count(*) over()::int as total_count
      from app.class_costs c
      join app.cost_categories cat on cat.code = c.category
      left join app.classes k on k.id = c.class_id
      where (${month ?? null}::date is null or c.month = ${month ?? null}::date)
        and (${like}::text is null or k.name ilike ${like} or c.note ilike ${like}
             or cat.label_en ilike ${like} or cat.label_id ilike ${like})
      ${orderBy(sorts, q, Prisma.sql`c.created_at ${Prisma.raw(q.dir === 'asc' ? 'asc' : 'desc')}, c.id`)}
      ${limitOffset(q)}`;
  }

  async insert(c: {
    classId: string | null;
    month: Date;
    category: CostCategory;
    amount: number;
    note: string | null;
    createdBy: string;
  }) {
    const row = await this.db.class_costs.create({
      data: {
        class_id: c.classId,
        month: c.month,
        category: c.category,
        amount: BigInt(c.amount),
        note: c.note,
        created_by: c.createdBy,
      },
      select: { id: true },
    });
    return row.id;
  }

  async find(id: string) {
    const row = await this.db.class_costs.findUnique({ where: { id }, select });
    return row ? flatten(row as Selected) : null;
  }

  async remove(id: string) {
    const { count } = await this.db.class_costs.deleteMany({ where: { id } });
    return count > 0;
  }
}
