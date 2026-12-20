import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_HEADER = 'X-CSRF-Protection';

// State-changing requests must come from our own site:
// 1. the browser-set Origin header has to match, and
// 2. a custom header must be present, which another site cannot add
//    without a CORS preflight, and this API does not allow CORS.
export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  if (req.get('Origin') !== env.clientOrigin || req.get(CSRF_HEADER) !== '1') {
    throw new AppError(403, 'CSRF_REJECTED', 'Request origin could not be verified');
  }
  next();
}
