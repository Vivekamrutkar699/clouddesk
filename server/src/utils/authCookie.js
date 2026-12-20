import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const AUTH_COOKIE = 'clouddesk_token';

const cookieOptions = {
  httpOnly: true, // page JavaScript cannot read it
  sameSite: 'lax', // not sent on cross-site POST, PATCH or DELETE
  secure: env.isProduction, // HTTPS only in production
  path: '/',
};

export function setAuthCookie(res, userId) {
  const token = jwt.sign({}, env.jwtSecret, {
    algorithm: 'HS256',
    subject: String(userId),
    expiresIn: env.jwtExpiresIn,
  });
  const { exp } = jwt.decode(token);

  res.cookie(AUTH_COOKIE, token, { ...cookieOptions, expires: new Date(exp * 1000) });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions);
}

// Returns the user id, or null if the token is missing, altered or expired.
export function readUserId(token) {
  if (!token) return null;

  try {
    return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] }).sub ?? null;
  } catch {
    return null;
  }
}
