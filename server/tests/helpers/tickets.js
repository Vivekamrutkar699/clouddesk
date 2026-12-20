import jwt from 'jsonwebtoken';
import request from 'supertest';
import { env } from '../../src/config/env.js';
import { User } from '../../src/models/User.js';
import { BROWSER_HEADERS } from './http.js';

export const newTicket = {
  title: 'Laptop will not start',
  description: 'The power light blinks and the screen stays black.',
  type: 'incident',
  category: 'hardware',
};

// Creates a user directly and signs their cookie, avoiding bcrypt and the login rate limit.
export async function signIn(app, role, name) {
  const user = await User.create({
    name,
    email: `${name.toLowerCase().replace(/\s+/g, '.')}@example.test`,
    passwordHash: 'unused',
    role,
  });
  const token = jwt.sign({}, env.jwtSecret, { subject: user.id, expiresIn: '1h' });
  const cookie = `clouddesk_token=${token}`;

  const send = (method, path, body) => {
    const req = request(app)[method](path).set(BROWSER_HEADERS).set('Cookie', cookie);
    return body === undefined ? req : req.send(body);
  };

  return {
    id: user.id,
    name,
    cookie,
    get: (path) => send('get', path),
    post: (path, body) => send('post', path, body),
    patch: (path, body) => send('patch', path, body),
    delete: (path) => send('delete', path),
  };
}

export async function createTicket(user, overrides) {
  const res = await user.post('/api/tickets', { ...newTicket, ...overrides });
  if (res.status !== 201) throw new Error(`Could not create ticket: ${JSON.stringify(res.body)}`);
  return res.body.data.ticket;
}
