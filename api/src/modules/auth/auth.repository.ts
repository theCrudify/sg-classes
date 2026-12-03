import type { Tx } from '../../core/db/Database.js';
import type { Locale, Role } from '../../core/codes.generated.js';

export interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  preferred_locale: Locale | null;
  is_active: boolean;
  must_change_password: boolean;
}

export interface IProfileRepository {
  findById(id: string): Promise<ProfileRow | null>;
  updateLocale(id: string, locale: Locale): Promise<ProfileRow>;
}

const columns = {
  id: true,
  email: true,
  full_name: true,
  role: true,
  preferred_locale: true,
  is_active: true,
  must_change_password: true,
} as const;

export class ProfileRepository implements IProfileRepository {
  constructor(private readonly db: Tx) {}

  async findById(id: string): Promise<ProfileRow | null> {
    // role and locale are foreign keys to their reference tables, so the codes are valid.
    return (await this.db.profiles.findUnique({ where: { id }, select: columns })) as ProfileRow | null;
  }

  async updateLocale(id: string, locale: Locale): Promise<ProfileRow> {
    return (await this.db.profiles.update({
      where: { id },
      data: { preferred_locale: locale },
      select: columns,
    })) as ProfileRow;
  }
}
