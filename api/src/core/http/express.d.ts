import type { AuthUser } from './AuthUser.js';

declare global {
  namespace Express {
    interface Request {
      id?: string;
      user?: AuthUser;
      /** Typed, validated input put here by the validate middleware. */
      dto?: unknown;
    }
  }
}

export {};
