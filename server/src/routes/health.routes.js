import { Router } from 'express';
import { isDatabaseHealthy } from '../config/db.js';

export const healthRouter = Router();

healthRouter.get('/', async (req, res) => {
  if (!(await isDatabaseHealthy())) {
    return res.status(503).json({
      success: false,
      error: { code: 'DATABASE_UNAVAILABLE', message: 'The database is not reachable' },
    });
  }
  res.json({ success: true, data: { status: 'ok', database: 'connected' } });
});
