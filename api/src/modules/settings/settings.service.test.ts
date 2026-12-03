import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { FixedClock } from '../../lib/clock.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import type { AuditEntry, IAuditRepository } from '../audit/audit.repository.js';
import type { ISettingsRepository, SettingRow } from './settings.repository.js';
import { SettingsService } from './settings.service.js';

class FakeSettings implements ISettingsRepository {
  reads = 0;
  rows: SettingRow[] = [
    {
      key: 'low_balance_minutes',
      value: 180,
      value_type: 'int',
      min_value: 0,
      max_value: 6000,
      description: '',
      updated_by_name: null,
      updated_at: new Date(),
    },
    {
      key: 'feature_payouts',
      value: false,
      value_type: 'bool',
      min_value: null,
      max_value: null,
      description: '',
      updated_by_name: null,
      updated_at: new Date(),
    },
  ];
  async listAll() {
    this.reads++;
    return this.rows.map((r) => ({ ...r }));
  }
  async update(key: string, value: unknown) {
    this.rows = this.rows.map((r) => (r.key === key ? { ...r, value } : r));
  }
}
class FakeAudit implements IAuditRepository {
  entries: AuditEntry[] = [];
  async record(e: AuditEntry) {
    this.entries.push(e);
  }
  async list() {
    return [];
  }
}
const admin: AuthUser = {
  id: 'a1',
  email: 'admin@sg.test',
  fullName: 'Nadia',
  role: 'admin',
  preferredLocale: null,
};

function setup() {
  const settings = new FakeSettings();
  const audit = new FakeAudit();
  const service = new SettingsService(new FakeUnitOfWork({ settings, audit }), new FixedClock(new Date()));
  return { settings, audit, service };
}

describe('SettingsService', () => {
  it('reads tunables once per minute', async () => {
    const { settings, service } = setup();
    expect(await service.int('low_balance_minutes')).toBe(180);
    await service.int('low_balance_minutes');
    expect(settings.reads).toBe(1);
  });

  it('scenario 33: 120 applies at once and is audit-logged; 100000 is out of range', async () => {
    const { audit, service } = setup();
    await service.update(admin, 'low_balance_minutes', 120);
    expect(await service.int('low_balance_minutes')).toBe(120);
    expect(audit.entries[0]).toMatchObject({ action: 'setting.update', after: { value: 120 } });
    await expect(service.update(admin, 'low_balance_minutes', 100000)).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
  });

  it('checks the type and refuses unknown keys', async () => {
    const { service } = setup();
    await expect(service.update(admin, 'feature_payouts', 1)).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
    await expect(service.update(admin, 'nope', 1)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
