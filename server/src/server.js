import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';

try {
  await connectDatabase(env.mongoUri);
  console.log('Connected to MongoDB');
} catch (error) {
  // Only the error type is printed: messages can echo parts of the connection string.
  console.error(`Could not connect to MongoDB (${error.name}). Is the MongoDB service running?`);
  process.exit(1);
}

createApp().listen(env.port, (error) => {
  if (error) throw error;
  console.log(`CloudDesk API listening on http://localhost:${env.port}`);
});
