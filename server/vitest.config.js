import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { runDatabaseUri } from './tests/helpers/runDatabase.js';

const envFile = fileURLToPath(new URL('.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  test: {
    // Test files in one run share a database, so they run one at a time.
    fileParallelism: false,
    globalSetup: './tests/helpers/runDatabase.js',
    // The app under test only ever receives the test database and a throwaway secret.
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: runDatabaseUri(process.env.MONGODB_TEST_URI ?? '', process.pid),
      TEST_RUN_ID: String(process.pid),
      JWT_SECRET: randomBytes(32).toString('hex'),
      JWT_EXPIRES_IN: '1d',
      CLIENT_ORIGIN: 'http://localhost:5173',
    },
  },
});
