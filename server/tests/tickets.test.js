import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Ticket } from '../src/models/Ticket.js';
import { clearTestDatabase, connectTestDatabase, disconnectDatabase } from './helpers/db.js';
import { BROWSER_HEADERS } from './helpers/http.js';
import { createTicket, newTicket, signIn } from './helpers/tickets.js';

const app = createApp();
const MISSING_ID = 'a'.repeat(24);
let alice;
let bob;
let agent;

beforeAll(connectTestDatabase);
afterAll(disconnectDatabase);
beforeEach(async () => {
  await clearTestDatabase();
  alice = await signIn(app, 'employee', 'Alice');
  bob = await signIn(app, 'employee', 'Bob');
  agent = await signIn(app, 'agent', 'Gina Agent');
});

const titles = (res) => res.body.data.tickets.map((t) => t.title);

describe('creating tickets', () => {
  it('starts open, owned by the logged-in user, with a history entry', async () => {
    const res = await alice.post('/api/tickets', newTicket);
    const { ticket } = res.body.data;

    expect(res.status).toBe(201);
    expect(ticket).toMatchObject({
      status: 'open',
      priority: 'medium',
      assignedTo: null,
      resolution: null,
      resolvedAt: null,
      createdBy: { id: alice.id, name: 'Alice' },
    });
    expect(ticket.reference).toBe(`CD-${ticket.id.slice(-6).toUpperCase()}`);
    expect(ticket.activity).toHaveLength(1);
    expect(ticket.activity[0]).toMatchObject({ action: 'created', actor: { id: alice.id } });
    expect(JSON.stringify(ticket)).not.toMatch(/passwordHash|priorityRank|deletedAt|_id/);
  });

  it.each([
    ['status', { status: 'resolved' }],
    ['createdBy', { createdBy: MISSING_ID }],
    ['assignedTo', { assignedTo: MISSING_ID }],
    ['comments', { comments: [] }],
    ['activity', { activity: [] }],
  ])('rejects a submitted %s', async (field, extra) => {
    const res = await alice.post('/api/tickets', { ...newTicket, ...extra });

    expect(res.status).toBe(400);
    expect(await Ticket.countDocuments()).toBe(0);
  });

  it.each([
    ['title', { title: '  ' }],
    ['title', { title: 'x'.repeat(151) }],
    ['description', { description: '' }],
    ['description', { description: 'x'.repeat(5001) }],
    ['type', { type: 'question' }],
    ['category', { category: undefined }],
    ['priority', { priority: 'urgent' }],
  ])('rejects an invalid %s', async (field, override) => {
    const res = await alice.post('/api/tickets', { ...newTicket, ...override });

    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
  });
});

describe('ownership', () => {
  let ticket;
  beforeEach(async () => {
    ticket = await createTicket(alice);
  });

  it('lets the owner and agents read a ticket', async () => {
    expect((await alice.get(`/api/tickets/${ticket.id}`)).status).toBe(200);
    expect((await agent.get(`/api/tickets/${ticket.id}`)).status).toBe(200);
  });

  it("answers another employee's ticket exactly like a missing one", async () => {
    const other = await bob.get(`/api/tickets/${ticket.id}`);
    const missing = await bob.get(`/api/tickets/${MISSING_ID}`);

    expect(other.status).toBe(404);
    expect(other.body).toEqual(missing.body);
  });

  it("does not let an employee comment on another employee's ticket", async () => {
    const res = await bob.post(`/api/tickets/${ticket.id}/comments`, { message: 'Intruding' });

    expect(res.status).toBe(404);
    expect((await Ticket.findById(ticket.id)).comments).toHaveLength(0);
  });

  it("never lists another employee's tickets, even when searching", async () => {
    const list = await bob.get('/api/tickets');
    const search = await bob.get('/api/tickets?search=laptop');

    expect(list.body.data.pagination.total).toBe(0);
    expect(search.body.data.tickets).toEqual([]);
  });

  it('returns only own matches, and counts only them, when searching with a filter', async () => {
    await createTicket(alice, { title: 'VPN fails for Alice' });
    await createTicket(bob, { title: 'VPN fails for Bob' });
    const query = '/api/tickets?search=vpn&status=open';

    // Both tickets match the query: the agent sees the two of them.
    expect((await agent.get(query)).body.data.pagination.total).toBe(2);

    const res = await bob.get(query);
    expect(titles(res)).toEqual(['VPN fails for Bob']);
    expect(res.body.data.pagination).toEqual({ page: 1, limit: 10, total: 1, totalPages: 1 });
  });

  it('cannot be widened with a createdBy parameter', async () => {
    const res = await bob.get(`/api/tickets?createdBy=${alice.id}`);

    expect(res.status).toBe(400);
  });

  it.each([
    ['change status', (t) => alice.patch(`/api/tickets/${t}`, { status: 'resolved' })],
    ['change priority', (t) => alice.patch(`/api/tickets/${t}`, { priority: 'critical' })],
    ['assign', (t) => alice.patch(`/api/tickets/${t}`, { assignedTo: agent.id })],
    ['delete', (t) => alice.delete(`/api/tickets/${t}`)],
    ['list agents', () => alice.get('/api/users/agents')],
  ])('forbids an employee to %s', async (label, call) => {
    const res = await call(ticket.id);
    const stored = await Ticket.findById(ticket.id);

    expect(res.status).toBe(403);
    expect(stored).toMatchObject({
      status: 'open',
      priority: 'medium',
      assignedTo: null,
      deletedAt: null,
    });
  });
});

describe('listing, filtering and pagination', () => {
  beforeEach(async () => {
    await createTicket(alice, { title: 'VPN drops', category: 'network', priority: 'high' });
    await createTicket(alice, { title: 'Need Figma licence', type: 'service_request', category: 'software', priority: 'low' });
    await createTicket(bob, { title: 'Locked account (admin)', category: 'access', priority: 'critical' });
  });

  it('shows agents everything, newest first, without comments or history', async () => {
    const res = await agent.get('/api/tickets');

    expect(titles(res)).toEqual(['Locked account (admin)', 'Need Figma licence', 'VPN drops']);
    expect(res.body.data.pagination).toEqual({ page: 1, limit: 10, total: 3, totalPages: 1 });
    expect(res.body.data.tickets[0]).not.toHaveProperty('comments');
    expect(res.body.data.tickets[0]).not.toHaveProperty('activity');
  });

  it('pages through results without repeats', async () => {
    const first = await agent.get('/api/tickets?limit=2&page=1');
    const second = await agent.get('/api/tickets?limit=2&page=2');

    expect(first.body.data.pagination).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });
    expect(new Set([...titles(first), ...titles(second)]).size).toBe(3);
  });

  it.each([
    ['category=network', ['VPN drops']],
    ['priority=low', ['Need Figma licence']],
    ['type=service_request', ['Need Figma licence']],
    ['status=resolved', []],
    ['search=vpn', ['VPN drops']],
    ['category=network&priority=low', []],
  ])('filters by %s', async (query, expected) => {
    expect(titles(await agent.get(`/api/tickets?${query}`))).toEqual(expected);
  });

  it('sorts priority by urgency rather than alphabetically', async () => {
    const res = await agent.get('/api/tickets?sort=-priority');

    expect(res.body.data.tickets.map((t) => t.priority)).toEqual(['critical', 'high', 'low']);
  });

  it('treats search text literally, not as a regular expression', async () => {
    expect(titles(await agent.get('/api/tickets?search=.*'))).toEqual([]);
    expect(titles(await agent.get('/api/tickets?search=(admin)'))).toEqual([
      'Locked account (admin)',
    ]);
  });

  it.each([
    'limit=0',
    'limit=101',
    'page=0',
    'page=-1',
    'limit=abc',
    'sort=passwordHash',
    'status=closed',
    'status[$ne]=open',
    'status=open&status=resolved',
    `search=${'x'.repeat(101)}`,
  ])('rejects the query %s', async (query) => {
    expect((await agent.get(`/api/tickets?${query}`)).status).toBe(400);
  });

  it.each([
    'page=100001',
    'page=99999999999999999999',
    'page=1.5',
    'page=1e2',
    'page=0x10',
    'page=%2B3',
    'page=%203',
    'page=',
    'page=1&page=2',
    'limit=1.5',
    'limit=1e1',
    'limit=',
    'status=',
    'status=OPEN',
    'status=open,resolved',
    'priority=URGENT',
    'category=Hardware',
    'type=',
    'sort=',
    'sort=-status',
    '__proto__[x]=1',
    'constructor=1',
    'createdBy=x',
  ])('also rejects the odd query %s with the standard validation error', async (query) => {
    const res = await agent.get(`/api/tickets?${query}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('accepts the largest page number, and answers a page past the end truthfully', async () => {
    const last = await agent.get('/api/tickets?page=100000');
    const beyond = await agent.get('/api/tickets?limit=2&page=5');

    for (const res of [last, beyond]) {
      expect(res.status).toBe(200);
      expect(res.body.data.tickets).toEqual([]);
    }
    expect(last.body.data.pagination).toEqual({ page: 100000, limit: 10, total: 3, totalPages: 1 });
    expect(beyond.body.data.pagination).toEqual({ page: 5, limit: 2, total: 3, totalPages: 2 });
  });
});

describe('comments', () => {
  let ticket;
  beforeEach(async () => {
    ticket = await createTicket(alice);
  });
  const path = () => `/api/tickets/${ticket.id}/comments`;

  it('records the authenticated author for employees and agents', async () => {
    await alice.post(path(), { message: 'Still broken' });
    const res = await agent.post(path(), { message: 'Looking now' });

    expect(res.status).toBe(201);
    expect(res.body.data.ticket.comments.map((c) => [c.author.name, c.message])).toEqual([
      ['Alice', 'Still broken'],
      ['Gina Agent', 'Looking now'],
    ]);
  });

  it('rejects a submitted author', async () => {
    const res = await alice.post(path(), { message: 'Hi', author: agent.id });

    expect(res.status).toBe(400);
  });

  it.each(['   ', 'x'.repeat(2001)])('rejects an empty or oversized message', async (message) => {
    expect((await alice.post(path(), { message })).status).toBe(400);
  });

  it('stops at the per-ticket comment limit', async () => {
    const comments = Array.from({ length: 500 }, () => ({ author: alice.id, message: 'm' }));
    await Ticket.updateOne({ _id: ticket.id }, { $set: { comments } });
    const res = await alice.post(path(), { message: 'one more' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('COMMENT_LIMIT');
  });
});

describe('request protection', () => {
  const routes = [
    ['get', '/api/tickets'],
    ['post', '/api/tickets'],
    ['get', `/api/tickets/${MISSING_ID}`],
    ['patch', `/api/tickets/${MISSING_ID}`],
    ['delete', `/api/tickets/${MISSING_ID}`],
    ['post', `/api/tickets/${MISSING_ID}/comments`],
    ['get', '/api/users/agents'],
  ];

  it.each(routes)('requires login for %s %s', async (method, url) => {
    const res = await request(app)[method](url).set(BROWSER_HEADERS);

    expect(res.status).toBe(401);
  });

  it.each(routes.filter(([method]) => method !== 'get'))(
    'blocks %s %s without the CSRF headers, even with a valid cookie',
    async (method, url) => {
      const res = await request(app)[method](url).set('Cookie', agent.cookie);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('CSRF_REJECTED');
    },
  );

  it.each(['abc', '123', 'z'.repeat(24), 'aaaaaaaaaaaa'])(
    'answers 400 for the malformed id %s',
    async (id) => {
      const responses = await Promise.all([
        agent.get(`/api/tickets/${id}`),
        agent.patch(`/api/tickets/${id}`, { status: 'open' }),
        agent.delete(`/api/tickets/${id}`),
        agent.post(`/api/tickets/${id}/comments`, { message: 'hi' }),
      ]);

      for (const res of responses) {
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('INVALID_ID');
      }
    },
  );
});
