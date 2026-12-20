import bcrypt from 'bcrypt';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { requireAuth, requireRole } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/errorHandlers.js';
import { User } from '../src/models/User.js';
import { clearTestDatabase, connectTestDatabase, disconnectDatabase } from './helpers/db.js';
import { BROWSER_HEADERS } from './helpers/http.js';

const account = { name: 'Test Person', email: 'person@example.test', password: 'Sup3r-secret!' };
let app;

beforeAll(connectTestDatabase);
afterAll(disconnectDatabase);
beforeEach(async () => {
  await clearTestDatabase();
  app = createApp(); // fresh rate limit counter for each test
});

const post = (path, body, agent = request(app)) =>
  agent.post(path).set(BROWSER_HEADERS).send(body);
const register = (overrides, agent) =>
  post('/api/auth/register', { ...account, ...overrides }, agent);
const cookieOf = (res) => res.headers['set-cookie']?.[0] ?? '';

describe('registration', () => {
  it('creates an employee and sets a protected cookie', async () => {
    const res = await register();

    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ email: account.email, role: 'employee' });
    expect(cookieOf(res)).toContain('clouddesk_token=');
    expect(cookieOf(res)).toContain('HttpOnly');
    expect(cookieOf(res)).toContain('SameSite=Lax');
    expect(cookieOf(res)).toContain('Expires=');
  });

  it('stores a bcrypt hash and never returns the password or hash', async () => {
    const res = await register();
    const stored = await User.findOne().select('+passwordHash');

    expect(stored.passwordHash).not.toBe(account.password);
    expect(await bcrypt.compare(account.password, stored.passwordHash)).toBe(true);
    expect(JSON.stringify(res.body)).not.toMatch(/password|\$2b\$/i);
  });

  it('normalises the email address', async () => {
    const res = await register({ email: '  Person@Example.TEST ' });

    expect(res.body.data.user.email).toBe(account.email);
  });

  it('rejects a duplicate email regardless of letter case', async () => {
    expect((await register()).status).toBe(201);
    const res = await register({ email: 'PERSON@example.test' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_IN_USE');
    expect(await User.countDocuments()).toBe(1);
  });

  it('creates only one account for simultaneous equivalent emails', async () => {
    const emails = [
      'person@example.test',
      'PERSON@example.test',
      'Person@Example.Test',
      '  person@example.test ',
      'person@EXAMPLE.TEST',
    ];
    const results = await Promise.all(emails.map((email) => register({ email })));

    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
    expect(results.filter((r) => r.status === 409).map((r) => r.body.error.code)).toEqual(
      Array(4).fill('EMAIL_IN_USE'),
    );
    expect(await User.countDocuments()).toBe(1);
    expect((await User.findOne()).email).toBe(account.email);
  });

  it('cannot be used to create an agent', async () => {
    const res = await register({ role: 'agent' });

    expect(res.status).toBe(400);
    expect(await User.countDocuments()).toBe(0);
  });

  it.each([
    ['name', { name: ' ' }],
    ['name', { name: 'a'.repeat(101) }],
    ['email', { email: 'not-an-email' }],
    ['email', { email: { $ne: null } }],
    ['password', { password: 'short' }],
    ['password', { password: 'x'.repeat(73) }],
  ])('rejects an invalid %s', async (field, overrides) => {
    const res = await register(overrides);

    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
  });
});

describe('login', () => {
  beforeEach(() => register());

  it('accepts correct credentials', async () => {
    const res = await post('/api/auth/login', {
      email: 'Person@example.test',
      password: account.password,
    });

    expect(res.status).toBe(200);
    expect(cookieOf(res)).toContain('HttpOnly');
    expect(res.body.data.user).not.toHaveProperty('passwordHash');
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await post('/api/auth/login', { email: account.email, password: 'wrong-pass' });
    const unknown = await post('/api/auth/login', {
      email: 'nobody@example.test',
      password: 'wrong-pass',
    });

    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(cookieOf(wrong)).toBe('');
  });

  it('rejects query operators in place of strings', async () => {
    const res = await post('/api/auth/login', { email: { $gt: '' }, password: { $gt: '' } });

    expect(res.status).toBe(400);
  });

  it('blocks the 21st wrong attempt from one address', async () => {
    const responses = [];
    for (let i = 0; i < 21; i += 1) {
      responses.push(await post('/api/auth/login', { email: account.email, password: 'wrong-pass' }));
    }

    expect(responses.slice(0, 20).every((res) => res.status === 401)).toBe(true);
    expect(responses[20].status).toBe(429);
    expect(responses[20].body.error.code).toBe('RATE_LIMITED');
  }, 30000);

  it('does not count correct logins, so people sharing an address are not locked out', async () => {
    const responses = [];
    for (let i = 0; i < 22; i += 1) {
      responses.push(await post('/api/auth/login', { email: account.email, password: account.password }));
    }

    expect(responses.map((res) => res.status)).toEqual(Array(22).fill(200));
  }, 60000);

  it('still blocks wrong guesses after correct logins', async () => {
    await post('/api/auth/login', { email: account.email, password: account.password });
    let last;
    for (let i = 0; i < 21; i += 1) {
      last = await post('/api/auth/login', { email: account.email, password: 'wrong-pass' });
    }

    expect(last.status).toBe(429);
  }, 30000);
});

describe('registration rate limit', () => {
  it('counts every attempt, successful or not, and is separate from login', async () => {
    const responses = [];
    for (let i = 0; i < 21; i += 1) {
      responses.push(await post('/api/auth/register', { name: 'x' }));
    }
    const login = await post('/api/auth/login', { email: account.email, password: 'wrong-pass' });

    expect(responses[19].status).toBe(400);
    expect(responses[20].status).toBe(429);
    expect(login.status).toBe(401);
  }, 30000);
});

describe('session', () => {
  it('returns the logged-in user, then 401 after logout', async () => {
    const agent = request.agent(app);
    await register({}, agent);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe(account.email);

    const out = await post('/api/auth/logout', {}, agent);
    expect(out.status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  const sign = (subject, secret = env.jwtSecret, expiresIn = '1h') =>
    jwt.sign({}, secret, { subject, expiresIn });

  it.each([
    ['no token', () => null],
    ['a malformed token', () => 'not-a-token'],
    ['a token signed with another secret', (id) => sign(id, 'x'.repeat(40))],
    ['an expired token', (id) => sign(id, env.jwtSecret, -10)],
  ])('rejects %s', async (label, makeToken) => {
    const { body } = await register();
    const token = makeToken(body.data.user.id);
    const req = request(app).get('/api/auth/me');
    if (token) req.set('Cookie', `clouddesk_token=${token}`);
    const res = await req;

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a valid token whose user no longer exists', async () => {
    const agent = request.agent(app);
    await register({}, agent);
    await User.deleteMany({});

    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});

describe('CSRF protection', () => {
  it.each([
    ['no Origin header', { 'X-CSRF-Protection': '1' }],
    ['another origin', { ...BROWSER_HEADERS, Origin: 'https://evil.example' }],
    ['no custom header', { Origin: BROWSER_HEADERS.Origin }],
  ])('blocks a request with %s', async (label, headers) => {
    const res = await request(app).post('/api/auth/register').set(headers).send(account);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REJECTED');
    expect(await User.countDocuments()).toBe(0);
  });
});

describe('role authorization', () => {
  // A throwaway route: the real agent-only endpoints arrive in Phase 3.
  const agentOnly = express();
  agentOnly.use(cookieParser());
  agentOnly.get('/agents-only', requireAuth, requireRole('agent'), (req, res) => res.json({}));
  agentOnly.use(errorHandler);

  const call = async (role) => {
    const user = await User.create({ ...account, passwordHash: 'unused', role });
    const token = jwt.sign({}, env.jwtSecret, { subject: user.id, expiresIn: '1h' });
    return request(agentOnly).get('/agents-only').set('Cookie', `clouddesk_token=${token}`);
  };

  it('forbids employees', async () => {
    expect((await call('employee')).status).toBe(403);
  });
  it('allows agents', async () => {
    expect((await call('agent')).status).toBe(200);
  });
  it('requires login first', async () => {
    expect((await request(agentOnly).get('/agents-only')).status).toBe(401);
  });
});
