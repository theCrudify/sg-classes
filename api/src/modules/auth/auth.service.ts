import type { Locale } from '../../core/codes.generated.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import type { IProfileLookup } from '../../core/middlewares/authenticate.js';
import type { Clock } from '../../lib/clock.js';
import type { IProfileRepository } from './auth.repository.js';
import { toAuthUser } from './auth.mapper.js';

// The caller's profile is the only cached data (B11): a role change applies within a minute.
const PROFILE_TTL_MS = 60_000;

export class AuthService implements IProfileLookup {
  private readonly cache = new Map<string, { user: AuthUser; expiresAt: number }>();

  constructor(
    private readonly profiles: IProfileRepository,
    private readonly clock: Clock,
  ) {}

  async findCaller(userId: string): Promise<AuthUser | null> {
    const now = this.clock.now().getTime();
    const hit = this.cache.get(userId);
    if (hit && hit.expiresAt > now) return hit.user;

    const row = await this.profiles.findById(userId);
    // A deactivated account can no longer use the API, even with a token issued earlier.
    if (!row || !row.is_active) {
      this.cache.delete(userId);
      return null;
    }
    const user = toAuthUser(row);
    this.cache.set(userId, { user, expiresAt: now + PROFILE_TTL_MS });
    return user;
  }

  /** Forget a cached profile after its role, status or password flag changes. */
  invalidate(userId: string): void {
    this.cache.delete(userId);
  }

  async updateLocale(caller: AuthUser, locale: Locale): Promise<AuthUser> {
    const user = toAuthUser(await this.profiles.updateLocale(caller.id, locale));
    this.cache.set(user.id, { user, expiresAt: this.clock.now().getTime() + PROFILE_TTL_MS });
    return user;
  }
}
