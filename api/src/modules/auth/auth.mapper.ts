import type { AuthUser } from '../../core/http/AuthUser.js';
import type { ProfileRow } from './auth.repository.js';
import type { MeResponseDto } from './auth.dto.js';

export function toAuthUser(row: ProfileRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    preferredLocale: row.preferred_locale,
    mustChangePassword: row.must_change_password,
  };
}

/** Allowlisted fields only; never spreads the row. */
export function toMeDto(user: AuthUser): MeResponseDto {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    preferredLocale: user.preferredLocale,
    mustChangePassword: user.mustChangePassword ?? false,
  };
}
