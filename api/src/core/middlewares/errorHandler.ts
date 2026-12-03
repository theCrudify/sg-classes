import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { Logger } from 'pino';
import { AppError } from '../errors/AppError.js';

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found.', details: {} } });
};

export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (err, req, res, _next) => {
    if (err instanceof AppError) {
      res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
      return;
    }
    // Malformed JSON body from express.json().
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({
        error: { code: 'VALIDATION_FAILED', message: 'The request body is not valid JSON.', details: {} },
      });
      return;
    }
    logger.error({ err, requestId: req.headers['x-request-id'] }, 'unhandled error');
    res
      .status(500)
      .json({ error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.', details: {} } });
  };
}
