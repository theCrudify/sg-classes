import { describe, expect, it } from 'vitest';
import { FixedClock } from '../../lib/clock.js';
import type { Locale } from '../../core/codes.generated.js';
import type { IProfileRepository, ProfileRow } from './auth.repository.js';
import { AuthService } from './auth.service.js';

class FakeProfiles implements IProfileRepository {
  reads = 0;
  constructor(public rows: Map<string, ProfileRow>) {}
  async findById(id: string) {
    this.reads++;
    return this.rows.get(id) ?? null;
  }
  async updateLocale(id: string, locale: Locale) {
    const row = { ...this.rows.get(id)!, preferred_locale: locale };
    this.rows.set(id, row);
    return row;
  }
}

const ayu: ProfileRow = {
  id: 'b1',
  email: 'tutor.ayu@sg.test',
  full_name: 'Ayu Lestari',
  role: 'tutor',
  preferred_locale: null,
  is_active: true,
  must_change_password: false,
};

function setup() {
  const repo = new FakeProfiles(new Map([[ayu.id, ayu]]));
  const clock = new FixedClock(new Date('2026-12-03T00:00:00Z'));
  return { repo, clock, service: new AuthService(repo, clock) };
}

describe('AuthService', () => {
  it('loads the role from the profile and caches it for 60 seconds', async () => {
    const { repo, clock, service } = setup();
    expect((await service.findCaller('b1'))?.role).toBe('tutor');
    await service.findCaller('b1');
    expect(repo.reads).toBe(1);
    clock.set(new Date('2026-12-03T00:01:01Z'));
    await service.findCaller('b1');
    expect(repo.reads).toBe(2);
  });

  it('returns null for a token whose user has no profile', async () => {
    expect(await setup().service.findCaller('nobody')).toBeNull();
  });

  it('updates the locale and serves the new value from the cache at once', async () => {
    const { repo, service } = setup();
    const caller = (await service.findCaller('b1'))!;
    await service.updateLocale(caller, 'id');
    expect((await service.findCaller('b1'))?.preferredLocale).toBe('id');
    expect(repo.reads).toBe(1);
  });
});
