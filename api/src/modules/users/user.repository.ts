import type { Tx } from '../../core/db/Database.js';
import type { Role } from '../../core/codes.generated.js';
import { afterCursor, type Cursor, NEWEST_FIRST } from '../../core/http/pagination.js';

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
  list(role: Role | undefined, cursor: Cursor | undefined, take: number): Promise<UserRow[]>;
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

  async list(role: Role | undefined, cursor: Cursor | undefined, take: number) {
    return (await this.db.profiles.findMany({
      where: { ...(role ? { role } : {}), ...afterCursor(cursor) },
      orderBy: NEWEST_FIRST,
      take,
      select,
    })) as UserRow[];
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
