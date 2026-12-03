import type { Env } from './config/env.js';
import { Database } from './core/db/Database.js';
import { Authenticator } from './core/middlewares/authenticate.js';
import { SystemClock, type Clock } from './lib/clock.js';
import { ProfileRepository } from './modules/auth/auth.repository.js';
import { AuthService } from './modules/auth/auth.service.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { MetaRepository } from './modules/meta/meta.repository.js';
import { MetaService } from './modules/meta/meta.service.js';
import { MetaController } from './modules/meta/meta.controller.js';

/**
 * Composition root: builds everything once per process (warm serverless instances reuse it).
 * Handlers never `new` a service or repository.
 */
export function buildContainer(env: Env, overrides: { db?: Database; clock?: Clock } = {}) {
  const db = overrides.db ?? new Database(env.DATABASE_URL, env.DB_POOL_MAX);
  const clock = overrides.clock ?? new SystemClock();

  const authService = new AuthService(new ProfileRepository(db.client), clock);
  const metaService = new MetaService(new MetaRepository(db.client));

  return {
    db,
    clock,
    authenticator: new Authenticator(
      { supabaseUrl: env.SUPABASE_URL, jwtSecret: env.SUPABASE_JWT_SECRET },
      authService,
    ),
    controllers: {
      auth: new AuthController(authService),
      meta: new MetaController(metaService),
    },
  };
}

export type Container = ReturnType<typeof buildContainer>;
