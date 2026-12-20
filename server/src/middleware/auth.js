import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { AUTH_COOKIE, readUserId } from '../utils/authCookie.js';

export async function requireAuth(req, res, next) {
  const userId = readUserId(req.cookies?.[AUTH_COOKIE]);
  // Load the user every time, so a removed account or changed role takes effect at once.
  const user = userId ? await User.findById(userId) : null;

  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Please log in to continue');

  req.user = user;
  next();
}

// Use after requireAuth.
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to do that');
    }
    next();
  };
}
