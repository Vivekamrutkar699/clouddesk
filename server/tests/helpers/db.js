import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';

// Safety guard: these helpers delete data, so they insist on a *_test database.
function assertTestDatabase() {
  const { name } = mongoose.connection;
  if (!name?.endsWith('_test')) {
    throw new Error(`Refusing to run tests against database "${name}": the name must end in _test`);
  }
}

export async function connectTestDatabase() {
  await connectDatabase(env.mongoUri);
  assertTestDatabase();
}

export async function clearTestDatabase() {
  assertTestDatabase();
  await Promise.all(Object.values(mongoose.connection.models).map((model) => model.deleteMany({})));
}

export { disconnectDatabase };
