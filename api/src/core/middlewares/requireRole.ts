import type { RequestHandler } from 'express';
import type { Role } from '../codes.generated.js';
import { ForbiddenError, UnauthenticatedError } from '../errors/AppError.js';

/** Guards a router prefix. The scoped repositories still decide which rows a role may see. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(new UnauthenticatedError());
    if (!roles.includes(req.user.role)) return next(new ForbiddenError());
    next();
  };
}
