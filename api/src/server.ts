import { loadEnv } from './config/env.js';
import { buildContainer } from './container.js';
import { buildApp } from './app.js';

const env = loadEnv();
const app = buildApp(env, buildContainer(env));

app.listen(env.PORT, () => {
  console.log(`api listening on http://localhost:${env.PORT}`);
});
