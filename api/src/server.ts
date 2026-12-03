import { loadEnv } from './config/env.js';
import { buildContainer } from './container.js';
import { buildApp } from './app.js';

const env = loadEnv();
const container = buildContainer(env);
const app = buildApp(env, container);

// Locally there is no cron: tidy statuses every 5 minutes (reads settle on their own anyway).
setInterval(() => {
  container.settlement.settleDue().catch((err: unknown) => console.error('settlement failed', err));
}, 5 * 60_000).unref();

app.listen(env.PORT, () => {
  console.log(`api listening on http://localhost:${env.PORT}`);
});
