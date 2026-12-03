import { loadEnv } from './config/env.js';
import { Database } from './core/db/Database.js';
import { buildApp } from './app.js';

const env = loadEnv();
const db = new Database(env.DATABASE_URL, env.DB_POOL_MAX);
const app = buildApp({ env, db });

app.listen(env.PORT, () => {
  console.log(`api listening on http://localhost:${env.PORT}`);
});
