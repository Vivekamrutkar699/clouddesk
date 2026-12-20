import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const envFile = fileURLToPath(new URL('.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  test: {
    // Test files share one database, so they run one at a time.
    fileParallelism: false,
    // The app under test only ever receives the test database and a throwaway secret.
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: process.env.MONGODB_TEST_URI ?? '',
      JWT_SECRET: randomBytes(32).toString('hex'),
      JWT_EXPIRES_IN: '1d',
      CLIENT_ORIGIN: 'http://localhost:5173',
    },
  },
});
