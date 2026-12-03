import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import pino from 'pino';
import { loadEnv, type Env } from './config/env.js';
import { buildContainer, type Container } from './container.js';
import { errorHandler, notFound } from './core/middlewares/errorHandler.js';
import { requestId } from './core/middlewares/requestId.js';
import { generateOpenApi } from './core/openapi/registry.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { metaRoutes } from './modules/meta/meta.routes.js';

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
    } catch {
      res.status(503).json({ status: 'degraded', db: 'unreachable' });
    }
  });

  const v1 = Router();
  v1.get('/openapi.json', (_req, res) => {
    res.json(generateOpenApi());
  });
  // Everything below needs a Supabase access token.
  v1.use(container.authenticator.middleware);
  v1.use(authRoutes(container.controllers.auth));
  v1.use(metaRoutes(container.controllers.meta));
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
