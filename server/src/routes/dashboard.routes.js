import { Router } from 'express';
import { z } from 'zod';
import { stats } from '../controllers/dashboard.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateQuery } from '../middleware/validate.js';

export const dashboardRouter = Router();

// The endpoint takes no parameters, so any (such as a user id) is rejected.
dashboardRouter.get('/stats', requireAuth, validateQuery(z.strictObject({})), stats);
