import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { Logger } from 'pino';
import { AppError } from '../errors/AppError.js';
import { mapDatabaseError } from '../errors/pgErrorMap.js';

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found.', details: {} } });
};

export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (err, req, res, _next) => {
    const appError = err instanceof AppError ? err : mapDatabaseError(err);
    if (appError) {
      res
        .status(appError.status)
        .json({ error: { code: appError.code, message: appError.message, details: appError.details } });
      return;
    }
    // Malformed JSON body from express.json().
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({
        error: { code: 'VALIDATION_FAILED', message: 'The request body is not valid JSON.', details: {} },
      });
      return;
    }
    logger.error({ err, requestId: req.id }, 'unhandled error');
    res
      .status(500)
      .json({ error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.', details: {} } });
  };
}
