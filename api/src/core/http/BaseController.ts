import type { Request, Response } from 'express';
import type { AuthUser } from './AuthUser.js';
import { UnauthenticatedError } from '../errors/AppError.js';

/**
 * The only base class besides AppError. Express 5 forwards rejected promises to the error
 * handler, so controllers need no try/catch.
 */
export abstract class BaseController {
  protected ok<T>(res: Response, body: T): void {
    res.status(200).json(body);
  }

  protected created<T>(res: Response, body: T): void {
    res.status(201).json(body);
  }

  protected user(req: Request): AuthUser {
    if (!req.user) throw new UnauthenticatedError();
    return req.user;
  }

  /** The validated input; its type is the endpoint's request DTO. */
  protected dto<T>(req: Request): T {
    return req.dto as T;
  }
}
