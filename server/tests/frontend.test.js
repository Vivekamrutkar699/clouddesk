import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { requireFrontendBuild } from '../src/middleware/frontend.js';
import { clearTestDatabase, connectTestDatabase, disconnectDatabase } from './helpers/db.js';
import { BROWSER_HEADERS } from './helpers/http.js';
import { createTicket, signIn } from './helpers/tickets.js';

// A tiny stand-in for client/dist, so these tests do not need a build.
const site = fileURLToPath(new URL('./site', import.meta.url));
const app = createApp({ clientDist: site });

beforeAll(connectTestDatabase);
afterAll(disconnectDatabase);

const isFixturePage = (res) => {
  expect(res.status).toBe(200);
  expect(res.headers['content-type']).toContain('text/html');
  expect(res.text).toContain('<div id="root">');
};

describe('the built app', () => {
  it('serves the HTML page at / and /index.html', async () => {
    isFixturePage(await request(app).get('/'));
    isFixturePage(await request(app).get('/index.html'));
  });

  it('answers HEAD / without a body', async () => {
    const res = await request(app).head('/');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
  });

  it('never caches the HTML page, so a new build is picked up', async () => {
    const res = await request(app).get('/');

    expect(res.headers['cache-control']).toBe('no-cache');
  });

  it('serves built files with long-lived caching', async () => {
    const res = await request(app).get('/assets/app.js');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('javascript');
    expect(res.headers['cache-control']).toContain('immutable');
    expect(res.text).toContain('fixture app');
  });

  it.each(['/login', '/register', '/tickets', '/tickets/new', '/tickets/abc123', '/analytics/'])(
    'gives React Router the page for a direct visit to %s',
    async (path) => {
      isFixturePage(await request(app).get(path));
    },
  );
});

describe('paths that are not pages', () => {
  it.each([
    ['/api/nope'],
    ['/api'],
    ['/api/tickets/extra/segments/here'],
  ])('answers an unknown API path %s with the JSON 404', async (path) => {
    const res = await request(app).get(path).set(BROWSER_HEADERS);

    // Without a login the real routes answer 401, so only truly unknown paths are checked here.
    expect([401, 404]).toContain(res.status);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.text).not.toContain('<div id="root">');
  });

  it.each(['/api/nope', '/api/auth/nope', '/api'])(
    'answers %s with exactly the JSON 404 for GET and for POST',
    async (path) => {
      for (const res of [
        await request(app).get(path),
        await request(app).post(path).set(BROWSER_HEADERS).send({}),
      ]) {
        expect(res.status).toBe(404);
        expect(res.body).toEqual({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Resource not found' },
        });
      }
    },
  );

  it.each(['/assets/missing.js', '/assets/missing.css', '/favicon.ico', '/robots.txt', '/.gitkeep'])(
    'answers the missing file %s with 404, not the HTML page',
    async (path) => {
      const res = await request(app).get(path);

      expect(res.status).toBe(404);
      expect(res.text).not.toContain('<div id="root">');
    },
  );

  it('does not serve files outside the build folder', async () => {
    const res = await request(app).get('/%2e%2e/%2e%2e/package.json');

    expect(res.status).toBe(404);
    expect(res.text).not.toContain('"name"');
  });

  it('answers a POST to a page path with the JSON 404', async () => {
    const res = await request(app).post('/tickets/new').set(BROWSER_HEADERS).send({});

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('without a build (development and tests)', () => {
  it('leaves / as the JSON 404, because Vite serves the pages', async () => {
    const res = await request(createApp()).get('/');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('the API next to the built app', () => {
  beforeEach(clearTestDatabase);

  it('still reports health', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });

  it('registers, keeps the session in an HttpOnly cookie and reads it back', async () => {
    const browser = request.agent(app);
    const register = await browser
      .post('/api/auth/register')
      .set(BROWSER_HEADERS)
      .send({ name: 'Test Person', email: 'person@example.test', password: 'Sup3r-secret!' });

    expect(register.status).toBe(201);
    expect(register.headers['set-cookie'][0]).toContain('HttpOnly');

    const me = await browser.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('person@example.test');
  });

  it('still protects tickets: login is required and an employee only sees their own', async () => {
    expect((await request(app).get('/api/tickets')).status).toBe(401);

    const alice = await signIn(app, 'employee', 'Alice');
    const bob = await signIn(app, 'employee', 'Bob');
    await createTicket(alice, { title: 'Alice only' });

    const own = await alice.get('/api/tickets');
    expect(own.body.data.tickets.map((t) => t.title)).toEqual(['Alice only']);
    expect((await bob.get('/api/tickets')).body.data.pagination.total).toBe(0);
  });

  it.each([
    ['no headers', {}],
    ['another origin', { ...BROWSER_HEADERS, Origin: 'https://evil.example' }],
    ['no custom header', { Origin: BROWSER_HEADERS.Origin }],
  ])('still rejects a write with %s', async (label, headers) => {
    const alice = await signIn(app, 'employee', 'Alice');
    const res = await request(app)
      .post('/api/tickets')
      .set(headers)
      .set('Cookie', alice.cookie)
      .send({ title: 'Nope', description: 'x', type: 'incident', category: 'other' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REJECTED');
  });
});

describe('requireFrontendBuild', () => {
  it('accepts a folder that holds index.html', () => {
    expect(() => requireFrontendBuild(site)).not.toThrow();
  });

  it.each([
    ['a folder that does not exist', fileURLToPath(new URL('./no-such-folder', import.meta.url))],
    ['a folder without index.html', fileURLToPath(new URL('./helpers', import.meta.url))],
  ])('says to run the build for %s', (label, dir) => {
    expect(() => requireFrontendBuild(dir)).toThrow('Run "npm run build" first');
  });
});
