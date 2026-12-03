import type { Tx } from '../../core/db/Database.js';
import type { CostCategory } from '../../core/codes.generated.js';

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
  list(month: Date | undefined): Promise<CostRow[]>;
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

  async list(month: Date | undefined): Promise<CostRow[]> {
    const rows = await this.db.class_costs.findMany({
      where: month ? { month } : {},
      orderBy: [{ month: 'desc' }, { created_at: 'desc' }],
      take: 200,
      select,
    });
    return rows.map((r) => flatten(r as Selected));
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
