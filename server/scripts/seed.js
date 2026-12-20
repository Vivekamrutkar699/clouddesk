import {
  connectDatabase,
  DatabaseStartupError,
  describeStartupError,
  disconnectDatabase,
} from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { readSeedAccounts, seedAccounts } from '../src/services/seed.service.js';

if (env.isProduction && process.env.ALLOW_PRODUCTION_SEED !== 'true') {
  console.error('Refusing to seed in production.');
  process.exit(1);
}

try {
  const accounts = readSeedAccounts(process.env);
  await connectDatabase(env.mongoUri);

  const result = await seedAccounts(accounts);
  console.log(`Support agent: ${result.agent}`);
  console.log(`Employee: ${result.employee}`);
} catch (error) {
  console.error(
    error instanceof DatabaseStartupError ? describeStartupError(error) : error.message,
  );
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
