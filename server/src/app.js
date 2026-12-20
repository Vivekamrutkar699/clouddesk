import express from 'express';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './middleware/errorHandlers.js';
import { healthRouter } from './routes/health.routes.js';

export const app = express();

app.use(helmet());
app.use(express.json({ limit: '100kb' }));

app.use('/api/health', healthRouter);

app.use(notFoundHandler);
app.use(errorHandler);
