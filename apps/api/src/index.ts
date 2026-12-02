import 'dotenv/config';
import { createApp } from './app.js';
import { loadEnv } from './core/env.js';

const env = loadEnv();
const app = createApp(env);

app.listen(env.PORT, () => {
  console.log(`CampusOps API listening on http://localhost:${env.PORT}`);
});
