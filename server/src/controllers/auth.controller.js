import { registerEmployee, verifyCredentials } from '../services/auth.service.js';
import { clearAuthCookie, setAuthCookie } from '../utils/authCookie.js';

export async function register(req, res) {
  const user = await registerEmployee(req.body);
  setAuthCookie(res, user._id);
  res.status(201).json({ success: true, data: { user } });
}

export async function login(req, res) {
  const user = await verifyCredentials(req.body);
  setAuthCookie(res, user._id);
  res.json({ success: true, data: { user } });
}

export function logout(req, res) {
  clearAuthCookie(res);
  res.json({ success: true, data: null });
}

export function me(req, res) {
  res.json({ success: true, data: { user: req.user } });
}
