import { createApp } from './app.js';
import { connectDatabase, describeStartupError, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { createShutdown, describeListenError } from './config/lifecycle.js';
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

// Express passes the error to this callback when the port cannot be used.
const server = createApp({ clientDist: env.isProduction ? clientDistPath : undefined }).listen(
  env.port,
  (error) => {
    if (error) {
      console.error(describeListenError(error, env.port));
      process.exit(1);
    }
    console.log(`CloudDesk listening on http://localhost:${env.port}`);
  },
);

const shutdown = createShutdown({ server, closeDatabase: disconnectDatabase, exit: process.exit });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => shutdown(signal));
