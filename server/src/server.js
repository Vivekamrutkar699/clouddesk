import { createApp } from './app.js';
import { connectDatabase, describeStartupError } from './config/db.js';
import { env } from './config/env.js';

try {
  await connectDatabase(env.mongoUri);
  console.log('Connected to MongoDB');
} catch (error) {
  console.error(describeStartupError(error));
  process.exit(1);
}

createApp().listen(env.port, (error) => {
  if (error) throw error;
  console.log(`CloudDesk API listening on http://localhost:${env.port}`);
});
