import { SETTING_VALUE_TYPE } from '../../core/codes.generated.js';
import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { NotFoundError, ValidationError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import type { Clock } from '../../lib/clock.js';
import type { IAuditRepository } from '../audit/audit.repository.js';
import type { ISettingsRepository, SettingRow } from './settings.repository.js';
import type { ListSettingsDto, SettingItemDto } from './settings.dto.js';
import { listInMemory, type List } from '../../core/http/listing.js';
import { toSettingDto } from './settings.mapper.js';

export type SettingKey =
  | 'invoice_hold_hours'
  | 'exhausted_hold_days'
  | 'low_balance_minutes'
  | 'default_package_hours'
  | 'lesson_min_minutes'
  | 'lesson_max_minutes'
  | 'lesson_step_minutes'
  | 'invoice_number_prefix'
  | 'tutor_withholding_rate_bp'
  | 'reminder_invoice_due_hours'
  | 'reminder_lesson_hours'
  | 'notification_max_attempts'
  | 'refund_number_prefix'
  | 'trend_months'
  | 'feature_packages'
  | 'feature_refunds'
  | 'feature_notifications'
  | 'feature_payouts'
  | 'feature_costs_forecast';

// A change is live everywhere within this window, with no deploy (A7.1).
const CACHE_MS = 60_000;

/** The only source of tunable numbers in the API. */
export class SettingsService {
  private cache: { rows: Map<string, SettingRow>; expiresAt: number } | undefined;

  constructor(
    private readonly uow: IUnitOfWork<{ settings: ISettingsRepository; audit: IAuditRepository }>,
    private readonly clock: Clock,
  ) {}

  private async rows(): Promise<Map<string, SettingRow>> {
    const now = this.clock.now().getTime();
    if (!this.cache || this.cache.expiresAt <= now) {
      const rows = await this.uow.read(({ settings }) => settings.listAll());
      this.cache = { rows: new Map(rows.map((r) => [r.key, r])), expiresAt: now + CACHE_MS };
    }
    return this.cache.rows;
  }

  private async get(key: SettingKey): Promise<unknown> {
    const row = (await this.rows()).get(key);
    if (!row) throw new Error(`Missing setting ${key}`);
    return row.value;
  }

  async int(key: SettingKey): Promise<number> {
    return Number(await this.get(key));
  }

  async text(key: SettingKey): Promise<string> {
    return String(await this.get(key));
  }

  async flag(key: SettingKey): Promise<boolean> {
    return (await this.get(key)) === true;
  }

  async list(query: ListSettingsDto['query']): Promise<List<SettingItemDto>> {
    return listInMemory([...(await this.rows()).values()].map(toSettingDto), query, {
      text: (s) => [s.key, s.description, s.updatedByName],
      sort: {
        key: (s) => s.key,
        description: (s) => s.description,
        range: (s) => s.minValue,
        updatedAt: (s) => s.updatedAt,
      },
    });
  }

  async update(admin: AuthUser, key: string, value: number | string | boolean): Promise<SettingItemDto> {
    const current = (await this.rows()).get(key);
    if (!current) throw new NotFoundError('This setting does not exist.');
    this.check(current, value);
    await this.uow.run(async ({ settings, audit }) => {
      await settings.update(key, value, admin.id);
      await audit.record({
        actorId: admin.id,
        action: 'setting.update',
        entity: 'setting',
        before: { key, value: current.value },
        after: { key, value },
      });
    });
    this.cache = undefined;
    const updated = (await this.rows()).get(key);
    return toSettingDto(updated!);
  }

  private check(s: SettingRow, value: number | string | boolean): void {
    const fail = (msg: string) => {
      throw new ValidationError(msg, { fieldErrors: { 'body.value': [msg] } });
    };
    if (s.value_type === SETTING_VALUE_TYPE.int) {
      if (typeof value !== 'number' || !Number.isInteger(value)) fail('Enter a whole number.');
      const n = value as number;
      if ((s.min_value !== null && n < s.min_value) || (s.max_value !== null && n > s.max_value)) {
        fail(`Enter a number from ${s.min_value} to ${s.max_value}.`);
      }
    } else if (s.value_type === SETTING_VALUE_TYPE.bool) {
      if (typeof value !== 'boolean') fail('Choose on or off.');
    } else if (typeof value !== 'string' || !/^[A-Z]{1,6}$/.test(value)) {
      fail('Use 1 to 6 capital letters.');
    }
  }
}
