import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';
import express from 'express';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { Ticket } from '../src/models/Ticket.js';
import { User } from '../src/models/User.js';
import { clearTestDatabase, connectTestDatabase, disconnectDatabase } from './helpers/db.js';
import { BROWSER_HEADERS } from './helpers/http.js';
import { createTicket, newTicket, signIn } from './helpers/tickets.js';

const site = fileURLToPath(new URL('./site', import.meta.url));
let app;

beforeAll(connectTestDatabase);
afterAll(disconnectDatabase);
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});
beforeEach(async () => {
  await clearTestDatabase();
  app = createApp(); // a fresh rate limit counter for every test
});

const attributes = (cookie) => cookie.split('; ').slice(1).map((part) => part.toLowerCase());

describe('the session cookie in production', () => {
  // `secure` is decided when the module loads, so load it again with NODE_ENV=production.
  async function cookieApp() {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'production');
    const { clearAuthCookie, setAuthCookie } = await import('../src/utils/authCookie.js');
    const tiny = express();
    tiny.get('/set', (req, res) => {
      setAuthCookie(res, '0123456789abcdef01234567');
      res.end();
    });
    tiny.get('/clear', (req, res) => {
      clearAuthCookie(res);
      res.end();
    });
    return tiny;
  }

  it('is HttpOnly, Secure and SameSite=Lax, valid for the whole site, with an expiry', async () => {
    const res = await request(await cookieApp()).get('/set');
    const [cookie] = res.headers['set-cookie'];

    expect(cookie).toMatch(/^clouddesk_token=[\w-]+\.[\w-]+\.[\w-]+;/);
    expect(attributes(cookie)).toEqual(
      expect.arrayContaining(['httponly', 'secure', 'samesite=lax', 'path=/']),
    );
    const expires = cookie.split('; ').find((part) => part.startsWith('Expires='));
    expect(Date.parse(expires.slice('Expires='.length))).toBeGreaterThan(Date.now());
  });

  it('is cleared with the same protective attributes, and a past expiry', async () => {
    const res = await request(await cookieApp()).get('/clear');
    const [cookie] = res.headers['set-cookie'];

    expect(cookie).toMatch(/^clouddesk_token=;/);
    expect(attributes(cookie)).toEqual(
      expect.arrayContaining(['httponly', 'secure', 'samesite=lax', 'path=/']),
    );
    expect(cookie).toContain('Expires=Thu, 01 Jan 1970');
  });

  it('is not marked Secure outside production, so local http development works', async () => {
    const res = await post('/api/auth/register', {
      name: 'Test Person',
      email: 'person@example.test',
      password: 'Sup3r-secret!',
    });

    expect(attributes(res.headers['set-cookie'][0])).not.toContain('secure');
  });
});

const post = (path, body) => request(app).post(path).set(BROWSER_HEADERS).send(body);

describe('security headers', () => {
  // The HTML page and the 429 are included, because a header missing from one path is a gap.
  async function responses() {
    const limited = createApp();
    let throttled;
    for (let i = 0; i < 21; i += 1) {
      throttled = await request(limited).post('/api/auth/register').set(BROWSER_HEADERS).send({});
    }
    const pages = createApp({ clientDist: site });
    return {
      'a successful API response': await request(app).get('/api/health'),
      'a 401': await request(app).get('/api/tickets'),
      'an unknown API path': await request(app).get('/api/nope'),
      'a validation error': await post('/api/auth/login', {}),
      'a rejected CSRF check': await request(app).post('/api/auth/login').send({}),
      'a rate-limited request': throttled,
      'the HTML page': await request(pages).get('/'),
      'a missing file': await request(pages).get('/assets/missing.js'),
    };
  }

  it('sends the protective headers on every kind of response and hides the framework', async () => {
    const all = await responses();
    expect(all['a rate-limited request'].status).toBe(429);

    for (const [label, res] of Object.entries(all)) {
      const h = res.headers;
      const problems = [];
      if (h['x-powered-by'] !== undefined) problems.push('x-powered-by is present');
      if (h['x-content-type-options'] !== 'nosniff') problems.push('x-content-type-options');
      if (!/max-age=\d{7,}/.test(h['strict-transport-security'] ?? '')) problems.push('hsts');
      if (h['x-frame-options'] !== 'SAMEORIGIN') problems.push('x-frame-options');
      if (h['referrer-policy'] !== 'no-referrer') problems.push('referrer-policy');
      if (h['cross-origin-opener-policy'] !== 'same-origin') problems.push('coop');
      if (h['cross-origin-resource-policy'] !== 'same-origin') problems.push('corp');
      for (const directive of [
        "default-src 'self'",
        "script-src 'self'",
        "object-src 'none'",
        "frame-ancestors 'self'",
        "base-uri 'self'",
      ]) {
        if (!h['content-security-policy']?.includes(directive)) problems.push(`csp ${directive}`);
      }
      expect({ label, problems }).toEqual({ label, problems: [] });
    }
  }, 30000);

  it('does not allow inline scripts or remote script sources in the policy', async () => {
    const { headers } = await request(app).get('/api/health');
    const scriptSrc = headers['content-security-policy']
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith('script-src '));

    expect(scriptSrc).toBe("script-src 'self'");
  });
});

describe('API responses are never cached', () => {
  it('sends Cache-Control: no-store on reads, writes, logins and every kind of error', async () => {
    const alice = await signIn(app, 'employee', 'Alice');
    const gina = await signIn(app, 'agent', 'Gina Agent');
    const ticket = await createTicket(alice);
    const url = `/api/tickets/${ticket.id}`;
    const wrongCsrf = { ...BROWSER_HEADERS, Origin: 'https://evil.example' };

    const calls = {
      'GET /api/auth/me': () => alice.get('/api/auth/me'),
      'GET /api/tickets': () => alice.get('/api/tickets'),
      'GET /api/tickets/:id': () => alice.get(url),
      'GET /api/dashboard/stats': () => alice.get('/api/dashboard/stats'),
      'GET /api/users/agents': () => gina.get('/api/users/agents'),
      'POST /api/tickets (201)': () => alice.post('/api/tickets', newTicket),
      'POST comment (201)': () => alice.post(`${url}/comments`, { message: 'Hello' }),
      'PATCH ticket (200)': () => gina.patch(url, { priority: 'high' }),
      'PATCH by employee (403)': () => alice.patch(url, { priority: 'low' }),
      'GET other ticket (404)': () => alice.get(`/api/tickets/${'a'.repeat(24)}`),
      'GET malformed id (400)': () => alice.get('/api/tickets/abc'),
      'POST invalid body (400)': () => alice.post('/api/tickets', {}),
      'POST with wrong origin (403)': () =>
        request(app).post('/api/tickets').set(wrongCsrf).set('Cookie', alice.cookie).send(newTicket),
      'POST login, wrong password (401)': () =>
        post('/api/auth/login', { email: 'nobody@example.test', password: 'wrong-pass' }),
      'POST logout (200)': () => alice.post('/api/auth/logout'),
      'DELETE ticket (200)': () => gina.delete(url),
    };

    const notStored = [];
    for (const [label, send] of Object.entries(calls)) {
      const res = await send();
      if (res.headers['cache-control'] !== 'no-store') {
        notStored.push(`${label}: ${res.headers['cache-control']} (status ${res.status})`);
      }
    }
    expect(notStored).toEqual([]);
  });

  it('leaves the built page and files to their own cache rules instead', async () => {
    const pages = createApp({ clientDist: site });

    expect((await request(pages).get('/')).headers['cache-control']).toBe('no-cache');
    expect((await request(pages).get('/assets/app.js')).headers['cache-control']).toContain(
      'immutable',
    );
  });
});

describe('CSRF protection', () => {
  const attempt = (headers, cookie) =>
    request(app).post('/api/tickets').set(headers).set('Cookie', cookie).send(newTicket);

  it('accepts the exact browser headers (positive control, header names are case-insensitive)', async () => {
    const alice = await signIn(app, 'employee', 'Alice');

    const res = await attempt({ origin: BROWSER_HEADERS.Origin, 'x-csrf-protection': '1' }, alice.cookie);

    expect(res.status).toBe(201);
  });

  it.each([
    ['a null origin', { ...BROWSER_HEADERS, Origin: 'null' }],
    ['an origin with a trailing slash', { ...BROWSER_HEADERS, Origin: 'http://localhost:5173/' }],
    ['an origin in capitals', { ...BROWSER_HEADERS, Origin: 'HTTP://LOCALHOST:5173' }],
    ['a look-alike host', { ...BROWSER_HEADERS, Origin: 'http://localhost:5173.evil.example' }],
    ['a longer host with the right start', { ...BROWSER_HEADERS, Origin: 'http://localhost:51730' }],
    ['another port', { ...BROWSER_HEADERS, Origin: 'http://localhost:5174' }],
    ['another scheme', { ...BROWSER_HEADERS, Origin: 'https://localhost:5173' }],
    ['an empty origin', { ...BROWSER_HEADERS, Origin: '' }],
    ['the header set to 0', { ...BROWSER_HEADERS, 'X-CSRF-Protection': '0' }],
    ['the header set to true', { ...BROWSER_HEADERS, 'X-CSRF-Protection': 'true' }],
    ['an empty header', { ...BROWSER_HEADERS, 'X-CSRF-Protection': '' }],
    ['a Referer but no Origin', { Referer: 'http://localhost:5173/', 'X-CSRF-Protection': '1' }],
  ])('rejects a write with %s, even with a valid login', async (label, headers) => {
    const alice = await signIn(app, 'employee', 'Alice');

    const res = await attempt(headers, alice.cookie);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REJECTED');
    expect(await Ticket.countDocuments()).toBe(0);
  });

  it('covers PATCH and DELETE as well as POST', async () => {
    const alice = await signIn(app, 'employee', 'Alice');
    const gina = await signIn(app, 'agent', 'Gina Agent');
    const { id } = await createTicket(alice);
    const forged = { Origin: 'https://evil.example', 'X-CSRF-Protection': '1' };

    const patch = await request(app).patch(`/api/tickets/${id}`).set(forged).set('Cookie', gina.cookie).send({ priority: 'critical' });
    const remove = await request(app).delete(`/api/tickets/${id}`).set(forged).set('Cookie', gina.cookie);

    expect([patch.status, remove.status]).toEqual([403, 403]);
    expect(await Ticket.findById(id)).toMatchObject({ priority: 'medium', deletedAt: null });
  });

  it('does not add CORS headers, so other sites cannot read API responses', async () => {
    const get = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    const preflight = await request(app)
      .options('/api/tickets')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'x-csrf-protection');

    for (const res of [get, preflight]) {
      const cors = Object.keys(res.headers).filter((name) => name.startsWith('access-control-'));
      expect(cors).toEqual([]);
    }
  });
});

describe('login rate limiting', () => {
  const password = 'Sup3r-secret!';
  const login = (email, pass = 'wrong-pass') => post('/api/auth/login', { email, password: pass });
  const registered = async () =>
    User.create({
      name: 'Real Person',
      email: 'real@example.test',
      passwordHash: await bcrypt.hash(password, 4), // cheap hash: only the speed of the test changes
    });

  it('limits attempts with unknown emails, and then refuses even the correct password', async () => {
    await registered();
    const statuses = [];
    for (let i = 0; i < 20; i += 1) statuses.push((await login(`nobody${i}@example.test`)).status);

    const blocked = await login('nobody20@example.test');
    const correct = await login('real@example.test', password);

    expect(statuses).toEqual(Array(20).fill(401));
    for (const res of [blocked, correct]) {
      expect(res.status).toBe(429);
      expect(res.body).toEqual({
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' },
      });
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.headers.ratelimit).toBeDefined();
    }
  }, 60000);

  it('counts wrong passwords and unknown emails together', async () => {
    await registered();
    for (let i = 0; i < 10; i += 1) {
      expect((await login('real@example.test')).status).toBe(401);
      expect((await login(`nobody${i}@example.test`)).status).toBe(401);
    }

    expect((await login('real@example.test')).status).toBe(429);
  }, 60000);
});
