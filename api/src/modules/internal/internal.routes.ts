import { Router, type RequestHandler } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { UnauthenticatedError } from '../../core/errors/AppError.js';
import { errorResponses, registry } from '../../core/openapi/registry.js';
import type { InternalController } from './internal.controller.js';
import { SettleResponse } from './internal.dto.js';

registry.registerPath({
  method: 'get',
  path: '/internal/settle',
  tags: ['Internal'],
  summary: 'Scheduled settlement (Vercel Cron); CRON_SECRET bearer, no user token',
  security: [],
  responses: {
    200: { description: 'Result', content: { 'application/json': { schema: SettleResponse } } },
    ...errorResponses(),
  },
});

/** Only the cron caller with CRON_SECRET may trigger a run (scenario 31). */
export function cronGuard(secret: string): RequestHandler {
  const expected = Buffer.from(`Bearer ${secret}`);
  return (req, _res, next) => {
    const got = Buffer.from(req.headers.authorization ?? '');
    if (got.length !== expected.length || !timingSafeEqual(got, expected))
      return next(new UnauthenticatedError());
    next();
  };
}

export function internalRoutes(c: InternalController, secret: string): Router {
  const router = Router();
  router.use('/internal', cronGuard(secret));
  router.get('/internal/settle', c.settle);
  router.post('/internal/settle', c.settle);
  return router;
}
