import { Router } from 'express';
import { listAgents } from '../controllers/user.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const userRouter = Router();

userRouter.get('/agents', requireAuth, requireRole('agent'), listAgents);
