import express, { Router, type Express, type RequestHandler } from 'express';
import helmetModule from 'helmet';
import cors from 'cors';
import pino from 'pino';
import { loadEnv, type Env } from './config/env.js';
import { buildContainer, type Container } from './container.js';
import { errorHandler, notFound } from './core/middlewares/errorHandler.js';
import { requestId } from './core/middlewares/requestId.js';
import { generateOpenApi } from './core/openapi/registry.js';
import { apiRoutes } from './routes.js';
import { internalRoutes } from './modules/internal/internal.routes.js';

// shortcut: Vercel type-checks helmet through types where the default export is not callable,
// so it is typed here; at runtime it is the helmet function (ESM and CommonJS). Drop when helmet
// ships a "types" export condition.
const helmet = helmetModule as unknown as () => RequestHandler;

export function buildApp(env: Env, container: Container): Express {
  const logger = pino({ level: env.NODE_ENV === 'test' ? 'silent' : 'info' });
  const app = express();
  app.disable('x-powered-by');
  app.use(requestId);
  app.use(helmet());
  app.use(cors({ origin: env.WEB_ORIGIN.split(','), credentials: false }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', async (_req, res) => {
    try {
      await container.db.ping();
      res.json({ status: 'ok', db: 'ok' });
    } catch (e) {
      logger.error({ err: (e as Error).message }, 'health: database ping failed');
      res.status(503).json({ status: 'degraded', db: 'unreachable' });
    }
  });

  const v1 = Router();
  v1.get('/openapi.json', (_req, res) => {
    res.json(generateOpenApi());
  });
  // The cron caller authenticates with CRON_SECRET instead of a user token.
  v1.use(internalRoutes(container.controllers.internal, env.CRON_SECRET));
  // Everything below needs a Supabase access token.
  v1.use(container.authenticator.middleware);
  v1.use(apiRoutes(container.controllers, container.settings));
  app.use('/api/v1', v1);

  app.use(notFound);
  app.use(errorHandler(logger));
  return app;
}

// Vercel imports the default export; env, pool and container are built once per warm instance.
let cached: Express | undefined;
export default function handler(req: express.Request, res: express.Response) {
  if (!cached) {
    const env = loadEnv();
    cached = buildApp(env, buildContainer(env));
  }
  return cached(req, res);
}
