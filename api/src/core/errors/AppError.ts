import { ERROR_STATUS, type ErrorCode } from './errorCodes.js';

export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.status = ERROR_STATUS[code];
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Some fields are invalid.', details: Record<string, unknown> = {}) {
    super('VALIDATION_FAILED', message, details);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Not found.') {
    super('NOT_FOUND', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have access to this area.') {
    super('FORBIDDEN', message);
  }
}

export class UnauthenticatedError extends AppError {
  constructor(message = 'Please sign in again.') {
    super('UNAUTHENTICATED', message);
  }
}

export class ConflictError extends AppError {}
