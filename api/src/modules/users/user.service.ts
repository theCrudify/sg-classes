import { randomBytes } from 'node:crypto';
import { ROLE, type Role } from '../../core/codes.generated.js';
import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { NotFoundError, ValidationError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { decodeCursor, toPage, type Page } from '../../core/http/pagination.js';
import type { ISupabaseAdmin } from '../../lib/SupabaseAdmin.js';
import type { IAuditRepository } from '../audit/audit.repository.js';
import type { AuthService } from '../auth/auth.service.js';
import type { IUserRepository } from './user.repository.js';
import type { UserDto } from './user.dto.js';
import { toUserDto } from './user.mapper.js';

export interface UserRepos {
  users: IUserRepository;
  audit: IAuditRepository;
}

/** D10: admins create tutor and student accounts; there is no self sign-up. */
export class UserService {
  constructor(
    private readonly uow: IUnitOfWork<UserRepos>,
    private readonly admin: ISupabaseAdmin,
    private readonly auth: AuthService,
  ) {}

  list(q: { limit: number; cursor?: string; role?: Role }): Promise<Page<UserDto>> {
    return this.uow.read(async ({ users }) =>
      toPage(await users.list(q.role, decodeCursor(q.cursor), q.limit + 1), q.limit, toUserDto),
    );
  }

  /** A one-time password the person must change at first sign-in. */
  async create(
    by: AuthUser,
    body: { email: string; fullName: string; role: Role; phone: string | null },
  ): Promise<UserDto & { temporaryPassword: string }> {
    const temporaryPassword = `Sg-${randomBytes(6).toString('base64url')}9`;
    // The Auth user is created first (a network call), outside the database transaction.
    const id = await this.admin.createUser(body.email, temporaryPassword, body.fullName);
    await this.uow.run(async ({ users, audit }) => {
      await users.insert({
        id,
        email: body.email,
        fullName: body.fullName,
        role: body.role,
        phone: body.phone,
      });
      await audit.record({
        actorId: by.id,
        action: 'user.create',
        entity: 'user',
        entityId: id,
        after: { email: body.email, role: body.role },
      });
    });
    const row = await this.uow.read(({ users }) => users.find(id));
    return { ...toUserDto(row!), temporaryPassword };
  }

  /** Deactivate or reactivate: sign-in is refused, history stays (scenario 47). */
  async setActive(by: AuthUser, id: string, isActive: boolean): Promise<UserDto> {
    const row = await this.uow.read(({ users }) => users.find(id));
    if (!row) throw new NotFoundError('Account not found.');
    if (row.role === ROLE.admin || id === by.id)
      throw new ValidationError('Admin accounts cannot be deactivated here.');
    await this.admin.setBanned(id, !isActive);
    await this.uow.run(async ({ users, audit }) => {
      await users.update(id, { is_active: isActive });
      await audit.record({
        actorId: by.id,
        action: isActive ? 'user.reactivate' : 'user.deactivate',
        entity: 'user',
        entityId: id,
      });
    });
    this.auth.invalidate(id);
    return toUserDto((await this.uow.read(({ users }) => users.find(id)))!);
  }

  async changePassword(user: AuthUser, password: string): Promise<void> {
    await this.admin.setPassword(user.id, password);
    await this.uow.run(async ({ users, audit }) => {
      await users.update(user.id, { must_change_password: false });
      await audit.record({
        actorId: user.id,
        action: 'user.change_password',
        entity: 'user',
        entityId: user.id,
      });
    });
    this.auth.invalidate(user.id);
  }
}
