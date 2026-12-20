import { rateLimit } from 'express-rate-limit';

// A new limiter (with its own counter) each time, so every app instance starts at zero.
// `onlyFailures` is for login: a correct password does not count against the allowance, so
// people sharing one office address cannot lock each other out. Only wrong guesses add up.
export function createAuthLimiter({ onlyFailures = false } = {}) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    skipSuccessfulRequests: onlyFailures,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      success: false,
      error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' },
    },
  });
}
