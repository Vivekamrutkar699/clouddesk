import { createApp } from './app.js';
import { connectDatabase, describeStartupError } from './config/db.js';
import { env } from './config/env.js';
import { clientDistPath, requireFrontendBuild } from './middleware/frontend.js';

// In production this server also serves the React app, so it must have been built.
if (env.isProduction) {
  try {
    requireFrontendBuild(clientDistPath);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

try {
  await connectDatabase(env.mongoUri);
  console.log('Connected to MongoDB');
} catch (error) {
  console.error(describeStartupError(error));
  process.exit(1);
}

createApp({ clientDist: env.isProduction ? clientDistPath : undefined }).listen(
  env.port,
  (error) => {
    if (error) throw error;
    console.log(`CloudDesk listening on http://localhost:${env.port}`);
  },
);
