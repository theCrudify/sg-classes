import { FakeUnitOfWork } from '../../src/core/db/UnitOfWork.js';
import type { AuthUser } from '../../src/core/http/AuthUser.js';
import { FixedClock } from '../../src/lib/clock.js';
import type { AuditEntry, IAuditRepository } from '../../src/modules/audit/audit.repository.js';
import type { ISettingsRepository, SettingRow } from '../../src/modules/settings/settings.repository.js';
import { SettingsService } from '../../src/modules/settings/settings.service.js';

export class FakeAudit implements IAuditRepository {
  entries: AuditEntry[] = [];
  async record(e: AuditEntry) {
    this.entries.push(e);
  }
  async list() {
    return [];
  }
}

const DEFAULTS: Record<string, number | string | boolean> = {
  invoice_hold_hours: 48,
  exhausted_hold_days: 7,
  low_balance_minutes: 180,
  default_package_hours: 12,
  lesson_min_minutes: 30,
  lesson_max_minutes: 240,
  lesson_step_minutes: 15,
  tutor_withholding_rate_bp: 0,
  trend_months: 6,
  notification_max_attempts: 5,
  reminder_invoice_due_hours: 24,
  reminder_lesson_hours: 24,
};

/** SettingsService over in-memory defaults, for service unit tests. */
export function fakeSettings(
  overrides: Record<string, number | string | boolean> = {},
  clock = new FixedClock(new Date()),
) {
  const rows: SettingRow[] = Object.entries({ ...DEFAULTS, ...overrides }).map(([key, value]) => ({
    key,
    value,
    value_type: typeof value === 'number' ? 'int' : typeof value === 'boolean' ? 'bool' : 'text',
    min_value: null,
    max_value: null,
    description: '',
    updated_by_name: null,
    updated_at: new Date(),
  }));
  const repo: ISettingsRepository = { listAll: async () => rows, update: async () => undefined };
  return new SettingsService(new FakeUnitOfWork({ settings: repo, audit: new FakeAudit() }), clock);
}

export const ADMIN: AuthUser = {
  id: 'admin',
  email: 'admin@sg.test',
  fullName: 'Nadia Admin',
  role: 'admin',
  preferredLocale: null,
};
export const STUDENT: AuthUser = {
  id: 'citra',
  email: 'student.citra@sg.test',
  fullName: 'Citra Dewi',
  role: 'student',
  preferredLocale: null,
};
