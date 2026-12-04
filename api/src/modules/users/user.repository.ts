import type { Tx } from '../../core/db/Database.js';
import type { Role } from '../../core/codes.generated.js';
import { Prisma } from '../../generated/prisma/client.js';
import { likePattern, limitOffset, orderBy } from '../../core/db/listSql.js';
import { type ListQuery } from '../../core/http/listing.js';
import type { USER_SORTS } from './user.dto.js';

export interface UserRow {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  phone: string | null;
  is_active: boolean;
  must_change_password: boolean;
  created_at: Date;
}

export interface IUserRepository {
  /** The admin's accounts table: searched by name, email or phone, sorted and paged in SQL. */
  search(
    q: ListQuery<(typeof USER_SORTS)[number]> & { role?: Role | undefined },
  ): Promise<(UserRow & { total_count: number })[]>;
  find(id: string): Promise<UserRow | null>;
  insert(u: { id: string; email: string; fullName: string; role: Role; phone: string | null }): Promise<void>;
  update(id: string, change: { is_active?: boolean; must_change_password?: boolean }): Promise<void>;
}

const select = {
  id: true,
  email: true,
  full_name: true,
  role: true,
  phone: true,
  is_active: true,
  must_change_password: true,
  created_at: true,
} as const;

export class UserRepository implements IUserRepository {
  constructor(private readonly db: Tx) {}

  search(q: ListQuery<(typeof USER_SORTS)[number]> & { role?: Role | undefined }) {
    const like = likePattern(q.q);
    const sorts = {
      name: Prisma.sql`lower(p.full_name)`,
      email: Prisma.sql`p.email`,
      role: Prisma.sql`r.sort_order`,
      status: Prisma.sql`p.is_active`,
      createdAt: Prisma.sql`p.created_at`,
    };
    return this.db.$queryRaw<(UserRow & { total_count: number })[]>`
      select p.id, p.email, p.full_name, p.role, p.phone, p.is_active, p.must_change_password, p.created_at,
             count(*) over()::int as total_count
      from app.profiles p
      join app.roles r on r.code = p.role
      where (${q.role ?? null}::text is null or p.role = ${q.role ?? null})
        and (${like}::text is null or p.full_name ilike ${like} or p.email ilike ${like} or p.phone ilike ${like}
             or r.label_en ilike ${like} or r.label_id ilike ${like})
      ${orderBy(sorts, q, Prisma.sql`p.id`)}
      ${limitOffset(q)}`;
  }

  async find(id: string) {
    return (await this.db.profiles.findUnique({ where: { id }, select })) as UserRow | null;
  }

  async insert(u: { id: string; email: string; fullName: string; role: Role; phone: string | null }) {
    await this.db.profiles.create({
      data: {
        id: u.id,
        email: u.email,
        full_name: u.fullName,
        role: u.role,
        phone: u.phone,
        must_change_password: true,
      },
    });
  }

  async update(id: string, change: { is_active?: boolean; must_change_password?: boolean }) {
    await this.db.profiles.update({ where: { id }, data: change });
  }
}
