import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectTestDatabase, disconnectDatabase } from './helpers/db.js';
import { BROWSER_HEADERS } from './helpers/http.js';

const app = createApp();

beforeAll(connectTestDatabase);
afterAll(disconnectDatabase);

describe('GET /api/health', () => {
  it('reports that the API and database are up', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { status: 'ok', database: 'connected' } });
  });

  it('returns 503 when the database is disconnected', async () => {
    await disconnectDatabase();
    const res = await request(app).get('/api/health');
    await connectTestDatabase();

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('DATABASE_UNAVAILABLE');
  });
});

describe('unknown API routes', () => {
  it('returns a JSON 404', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('malformed JSON', () => {
  it('returns 400 without leaking a stack trace', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set(BROWSER_HEADERS)
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(JSON.stringify(res.body)).not.toContain('at ');
  });
});

describe('API caching', () => {
  it.each([
    ['a successful response', '/api/health'],
    ['an error response', '/api/tickets'],
    ['an unknown path', '/api/does-not-exist'],
  ])('tells browsers and proxies not to keep %s', async (label, path) => {
    const res = await request(app).get(path);

    expect(res.headers['cache-control']).toBe('no-store');
  });
});
