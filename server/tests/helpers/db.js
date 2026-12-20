import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';

// Safety guard: these helpers delete data, so they insist on a *_test database.
function assertTestName(name) {
  if (!name || !/.+_test$/.test(name)) {
    throw new Error(`Refusing to run tests against database "${name}": the name must end in _test`);
  }
}

// Reads the database name the driver would use, without opening a connection.
function databaseNameFrom(uri) {
  try {
    return new mongoose.mongo.MongoClient(uri).options.dbName;
  } catch {
    // The parser's message can include the connection string, so it is not passed on.
    throw new Error('Refusing to run tests: MONGODB_TEST_URI is not a valid connection string');
  }
}

// For tests that start code which connects by itself: call this first with the URI it will use.
export function assertTestDatabaseUri(uri) {
  assertTestName(databaseNameFrom(uri));
}

// Checks before connecting, because connecting also creates collections and indexes.
export async function connectIfTestDatabase(uri, connect) {
  assertTestDatabaseUri(uri);
  await connect(uri);
  assertTestName(mongoose.connection.name);
}

export async function connectTestDatabase() {
  await connectIfTestDatabase(env.mongoUri, connectDatabase);
}

export async function clearTestDatabase() {
  assertTestName(mongoose.connection.name);
  await Promise.all(Object.values(mongoose.connection.models).map((model) => model.deleteMany({})));
}

export { disconnectDatabase };
