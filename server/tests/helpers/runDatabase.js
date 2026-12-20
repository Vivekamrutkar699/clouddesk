import mongoose from 'mongoose';

// Test runs that overlap would delete each other's data, so each run gets its own database:
// ".../clouddesk_test" becomes ".../clouddesk_<process id>_test".
// A name that does not end in _test is left alone, for the guard in db.js to refuse.
export function runDatabaseUri(uri, runId) {
  return uri.replace(/_test(?=\?|$)/, `_${runId}_test`);
}

// Vitest global setup: after all test files, drop the database this run created.
export default function setup(project) {
  const uri = project.config.env.MONGODB_URI;
  const runId = project.config.env.TEST_RUN_ID;

  return async () => {
    let connection;
    try {
      connection = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 5000 }).asPromise();
      // Only ever drop a database carrying this run's id.
      if (connection.name.endsWith(`_${runId}_test`)) await connection.dropDatabase();
    } catch (error) {
      console.warn(`Could not remove the test database (${error.name})`);
    } finally {
      await connection?.close();
    }
  };
}
