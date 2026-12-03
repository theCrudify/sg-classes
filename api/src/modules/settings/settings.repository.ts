import type { Tx } from '../../core/db/Database.js';

export interface SettingRow {
  key: string;
  value: unknown;
  value_type: string;
  min_value: number | null;
  max_value: number | null;
  description: string;
  updated_by_name: string | null;
  updated_at: Date;
}

export interface ISettingsRepository {
  listAll(): Promise<SettingRow[]>;
  update(key: string, value: unknown, actorId: string): Promise<void>;
}

export class SettingsRepository implements ISettingsRepository {
  constructor(private readonly db: Tx) {}

  async listAll(): Promise<SettingRow[]> {
    const rows = await this.db.app_settings.findMany({
      orderBy: { key: 'asc' },
      select: {
        key: true,
        value: true,
        value_type: true,
        min_value: true,
        max_value: true,
        description: true,
        updated_at: true,
        profiles: { select: { full_name: true } },
      },
    });
    return rows.map(({ profiles, min_value, max_value, ...r }) => ({
      ...r,
      min_value: min_value === null ? null : Number(min_value),
      max_value: max_value === null ? null : Number(max_value),
      updated_by_name: profiles?.full_name ?? null,
    }));
  }

  async update(key: string, value: unknown, actorId: string): Promise<void> {
    await this.db.app_settings.update({
      where: { key },
      data: { value: value as never, updated_by: actorId, updated_at: new Date() },
    });
  }
}
