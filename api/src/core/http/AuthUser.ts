import type { Locale, Role } from '../codes.generated.js';

/** The caller, loaded from app.profiles by the JWT subject. Never from user_metadata. */
export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  preferredLocale: Locale | null;
  mustChangePassword?: boolean;
}
