import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { csrfProtection } from './middleware/csrf.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandlers.js';
import { serveFrontend } from './middleware/frontend.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { dashboardRouter } from './routes/dashboard.routes.js';
import { healthRouter } from './routes/health.routes.js';
import { ticketRouter } from './routes/ticket.routes.js';
import { userRouter } from './routes/user.routes.js';

// `clientDist` is the built React app. It is only given in production; in development
// Vite serves the pages and forwards /api here.
export function createApp({ clientDist } = {}) {
  const app = express();

  app.use(helmet());
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  // Responses hold personal data, so browsers and proxies must not keep a copy.
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', csrfProtection);

  app.use('/api/health', healthRouter);
  app.use('/api/auth', createAuthRouter());
  app.use('/api/tickets', ticketRouter);
  app.use('/api/users', userRouter);
  app.use('/api/dashboard', dashboardRouter);
  // An unknown API path must stay a JSON 404, never the React page below.
  app.use('/api', notFoundHandler);

  if (clientDist) serveFrontend(app, clientDist);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
