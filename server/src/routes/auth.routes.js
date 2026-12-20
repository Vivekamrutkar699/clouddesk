import { Router } from 'express';
import { login, logout, me, register } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { createAuthLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/auth.validators.js';

export function createAuthRouter() {
  const router = Router();
  const registerLimiter = createAuthLimiter();
  const loginLimiter = createAuthLimiter({ onlyFailures: true });

  router.post('/register', registerLimiter, validateBody(registerSchema), register);
  router.post('/login', loginLimiter, validateBody(loginSchema), login);
  router.post('/logout', logout);
  router.get('/me', requireAuth, me);

  return router;
}
