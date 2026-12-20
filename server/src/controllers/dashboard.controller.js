import { getStats } from '../services/dashboard.service.js';

// Scope comes only from the logged-in user; nothing in the request can widen it.
export async function stats(req, res) {
  res.json({ success: true, data: await getStats(req.user) });
}
