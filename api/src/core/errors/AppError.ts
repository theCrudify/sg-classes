export class AppError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Some fields are invalid.', details: Record<string, unknown> = {}) {
    super('VALIDATION_FAILED', 400, message, details);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Not found.') {
    super('NOT_FOUND', 404, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have access to this area.') {
    super('FORBIDDEN', 403, message);
  }
}

export class UnauthenticatedError extends AppError {
  constructor(message = 'Please sign in again.') {
    super('UNAUTHENTICATED', 401, message);
  }
}

export class ConflictError extends AppError {
  constructor(code: string, message: string, details: Record<string, unknown> = {}) {
    super(code, 409, message, details);
  }
}
