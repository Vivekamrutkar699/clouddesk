import { User } from '../models/User.js';

export async function listAgents(req, res) {
  const agents = await User.find({ role: 'agent' }).select('name email role').sort({ name: 1 });
  res.json({ success: true, data: { agents } });
}
