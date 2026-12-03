import type { UserRow } from './user.repository.js';
import type { UserDto } from './user.dto.js';

export function toUserDto(r: UserRow): UserDto {
  return {
    id: r.id,
    email: r.email,
    fullName: r.full_name,
    role: r.role,
    phone: r.phone,
    isActive: r.is_active,
    mustChangePassword: r.must_change_password,
    createdAt: r.created_at.toISOString(),
  };
}
