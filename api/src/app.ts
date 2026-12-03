import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import pino from 'pino';
import { loadEnv, type Env } from './config/env.js';
import { Database } from './core/db/Database.js';
import { errorHandler, notFound } from './core/middlewares/errorHandler.js';

export interface AppDeps {
  env: Env;
  db: Database;
}

export function buildApp({ env, db }: AppDeps): Express {
  const logger = pino({ level: env.NODE_ENV === 'test' ? 'silent' : 'info' });
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: env.WEB_ORIGIN.split(','), credentials: false }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', async (_req, res) => {
    try {
      await db.ping();
      res.json({ status: 'ok', db: 'ok' });
    } catch {
      res.status(503).json({ status: 'degraded', db: 'unreachable' });
    }
  });

  app.use(notFound);
  app.use(errorHandler(logger));
  return app;
}

// Vercel imports the default export; the env and pool are built once per warm instance.
let cached: Express | undefined;
export default function handler(req: express.Request, res: express.Response) {
  if (!cached) {
    const env = loadEnv();
    cached = buildApp({ env, db: new Database(env.DATABASE_URL, env.DB_POOL_MAX) });
  }
  return cached(req, res);
}
