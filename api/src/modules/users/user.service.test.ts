import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { ADMIN, FakeAudit } from '../../../tests/fakes/settings.js';
import type { ISupabaseAdmin } from '../../lib/SupabaseAdmin.js';
import type { AuthService } from '../auth/auth.service.js';
import type { IUserRepository, UserRow } from './user.repository.js';
import { UserService } from './user.service.js';

function setup() {
  const calls: string[] = [];
  let row: UserRow | null = null;
  const users = {
    insert: async (u: { id: string; email: string; fullName: string; role: 'student' }) => {
      row = {
        id: u.id,
        email: u.email,
        full_name: u.fullName,
        role: u.role,
        phone: null,
        is_active: true,
        must_change_password: true,
        created_at: new Date(),
      };
    },
    find: async () => row,
    update: async (_id: string, c: Partial<UserRow>) => void (row = { ...row!, ...c }),
  } as unknown as IUserRepository;
  const admin: ISupabaseAdmin = {
    createUser: async () => (calls.push('create'), 'u1'),
    setPassword: async () => void calls.push('password'),
    setBanned: async (_id, banned) => void calls.push(banned ? 'ban' : 'unban'),
  };
  const auth = { invalidate: (id: string) => void calls.push(`invalidate:${id}`) } as unknown as AuthService;
  return {
    calls,
    row: () => row,
    service: new UserService(new FakeUnitOfWork({ users, audit: new FakeAudit() }), admin, auth),
  };
}

describe('UserService', () => {
  it('creates an account that must change its one-time password', async () => {
    const t = setup();
    const u = await t.service.create(ADMIN, {
      email: 'new@sg.test',
      fullName: 'New Student',
      role: 'student',
      phone: null,
    });
    expect(u).toMatchObject({ mustChangePassword: true, role: 'student' });
    expect(u.temporaryPassword).toMatch(/^Sg-/);
  });

  it('deactivation bans sign-in and drops the cached profile; history stays', async () => {
    const t = setup();
    await t.service.create(ADMIN, { email: 'x@sg.test', fullName: 'X', role: 'student', phone: null });
    await t.service.setActive(ADMIN, 'u1', false);
    expect(t.calls).toContain('ban');
    expect(t.calls).toContain('invalidate:u1');
    expect(t.row()?.is_active).toBe(false);
  });
});
