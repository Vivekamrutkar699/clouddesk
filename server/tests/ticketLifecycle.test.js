import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { Ticket } from '../src/models/Ticket.js';
import { User } from '../src/models/User.js';
import { clearTestDatabase, connectTestDatabase, disconnectDatabase } from './helpers/db.js';
import { createTicket, signIn } from './helpers/tickets.js';

const app = createApp();
let employee;
let agent;
let secondAgent;
let ticket;
let url;

beforeAll(connectTestDatabase);
afterAll(disconnectDatabase);
afterEach(() => vi.restoreAllMocks());
beforeEach(async () => {
  await clearTestDatabase();
  employee = await signIn(app, 'employee', 'Alice');
  agent = await signIn(app, 'agent', 'Gina Agent');
  secondAgent = await signIn(app, 'agent', 'Hari Agent');
  ticket = await createTicket(employee);
  url = `/api/tickets/${ticket.id}`;
});

const history = (res) =>
  res.body.data.ticket.activity.map((a) => [a.action, a.previousValue, a.newValue]);
const resolve = (resolution = 'Replaced the battery') =>
  agent.patch(url, { status: 'resolved', resolution });

describe('resolving and reopening', () => {
  it.each([
    ['no resolution', { status: 'resolved' }],
    ['a blank resolution', { status: 'resolved', resolution: '   ' }],
    ['a resolution without resolving', { resolution: 'Too early' }],
  ])('rejects %s', async (label, body) => {
    const res = await agent.patch(url, body);

    expect(res.status).toBe(400);
    expect((await Ticket.findById(ticket.id)).status).toBe('open');
  });

  it('records when and how a ticket was resolved', async () => {
    const res = await resolve();

    expect(res.status).toBe(200);
    expect(res.body.data.ticket).toMatchObject({
      status: 'resolved',
      resolution: 'Replaced the battery',
    });
    expect(Date.parse(res.body.data.ticket.resolvedAt)).not.toBeNaN();
  });

  it.each(['open', 'in_progress'])('reopens to %s, clearing the resolution', async (status) => {
    await resolve();
    const res = await agent.patch(url, { status });

    expect(res.body.data.ticket).toMatchObject({ status, resolvedAt: null, resolution: null });
    expect(history(res)).toContainEqual(['resolution_changed', 'Replaced the battery', null]);
  });

  it('needs a new resolution after reopening', async () => {
    await resolve();
    await agent.patch(url, { status: 'open' });

    expect((await agent.patch(url, { status: 'resolved' })).status).toBe(400);
  });

  it('lets an agent correct a resolution without moving resolvedAt', async () => {
    const first = await resolve();
    const res = await agent.patch(url, { resolution: 'Replaced the charger' });

    expect(res.body.data.ticket.resolution).toBe('Replaced the charger');
    expect(res.body.data.ticket.resolvedAt).toBe(first.body.data.ticket.resolvedAt);
  });
});

describe('assignment and activity history', () => {
  it('lists only agents as assignees', async () => {
    const res = await agent.get('/api/users/agents');

    expect(res.body.data.agents.map((a) => a.name)).toEqual(['Gina Agent', 'Hari Agent']);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it.each([
    ['an employee', () => employee.id],
    ['a user who does not exist', () => 'b'.repeat(24)],
    ['a malformed id', () => 'nobody'],
  ])('refuses to assign to %s', async (label, id) => {
    const res = await agent.patch(url, { assignedTo: id() });

    expect(res.status).toBe(400);
    expect((await Ticket.findById(ticket.id)).assignedTo).toBeNull();
  });

  it('assigns, reassigns and unassigns, naming each agent in the history', async () => {
    await agent.patch(url, { assignedTo: agent.id });
    await agent.patch(url, { assignedTo: secondAgent.id });
    const res = await agent.patch(url, { assignedTo: null });

    expect(res.body.data.ticket.assignedTo).toBeNull();
    expect(history(res).slice(1)).toEqual([
      ['assignment_changed', null, 'Gina Agent'],
      ['assignment_changed', 'Gina Agent', 'Hari Agent'],
      ['assignment_changed', 'Hari Agent', null],
    ]);
  });

  it('records each change with its old value, new value, actor and time', async () => {
    const res = await agent.patch(url, { status: 'in_progress', priority: 'critical' });
    const entries = res.body.data.ticket.activity.slice(1);

    expect(history(res).slice(1)).toEqual([
      ['priority_changed', 'medium', 'critical'],
      ['status_changed', 'open', 'in_progress'],
    ]);
    for (const entry of entries) {
      expect(entry.actor.id).toBe(agent.id);
      expect(Date.parse(entry.timestamp)).not.toBeNaN();
    }
  });

  it('adds nothing when the values are unchanged', async () => {
    const res = await agent.patch(url, { status: 'open', priority: 'medium', assignedTo: null });

    expect(res.status).toBe(200);
    expect(res.body.data.ticket.activity).toHaveLength(1);
    expect(res.body.data.ticket.updatedAt).toBe(ticket.updatedAt);
  });

  it.each([
    ['nothing', {}],
    ['title', { title: 'Rewritten' }],
    ['createdBy', { createdBy: 'b'.repeat(24) }],
    ['resolvedAt', { resolvedAt: new Date().toISOString() }],
    ['deletedAt', { deletedAt: null }],
    ['activity', { activity: [] }],
    ['a query operator', { $set: { status: 'resolved' } }],
  ])('rejects an update containing %s', async (label, body) => {
    expect((await agent.patch(url, body)).status).toBe(400);
  });

  it('returns 409 instead of overwriting a change made in between', async () => {
    const findOne = User.findOne.bind(User);
    const otherRequestSaves = async () => {
      const other = await Ticket.findById(ticket.id);
      other.priority = 'high';
      await other.save();
    };
    // Runs during the agent lookup, which happens after this request has loaded the ticket.
    // (The login check also goes through findOne, so it is passed straight on.)
    vi.spyOn(User, 'findOne').mockImplementation((filter) =>
      filter.role === 'agent' ? otherRequestSaves().then(() => findOne(filter)) : findOne(filter),
    );

    const res = await agent.patch(url, { assignedTo: secondAgent.id, priority: 'low' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('TICKET_CONFLICT');
    expect((await Ticket.findById(ticket.id)).priority).toBe('high');
  });
});

describe('role revocation', () => {
  it('forbids agent-only operations to the same cookie once the agent is demoted', async () => {
    expect((await agent.get('/api/users/agents')).status).toBe(200);

    await User.updateOne({ _id: agent.id }, { role: 'employee' });
    const responses = [
      await agent.patch(url, { priority: 'critical' }),
      await agent.delete(url),
      await agent.get('/api/users/agents'),
    ];

    for (const res of responses) {
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
    expect(await Ticket.findById(ticket.id)).toMatchObject({
      priority: 'medium',
      deletedAt: null,
    });
  });
});

describe('soft deletion', () => {
  it('drops a deleted ticket from filtered searches and their totals', async () => {
    const query = '/api/tickets?search=laptop&status=open';
    for (const user of [agent, employee]) {
      const before = await user.get(query);
      expect(before.body.data.tickets.map((t) => t.id)).toEqual([ticket.id]);
      expect(before.body.data.pagination.total).toBe(1);
    }

    expect((await agent.delete(url)).status).toBe(200);

    for (const user of [agent, employee]) {
      const after = await user.get(query);
      expect(after.status).toBe(200);
      expect(after.body.data.tickets).toEqual([]);
      expect(after.body.data.pagination.total).toBe(0);
    }
  });

  it('keeps the record but removes it from normal access', async () => {
    expect((await agent.delete(url)).status).toBe(200);

    const stored = await Ticket.findById(ticket.id);
    expect(stored.deletedAt).toBeInstanceOf(Date);
    expect(stored.activity.at(-1).action).toBe('deleted');

    for (const user of [agent, employee]) {
      expect((await user.get(url)).status).toBe(404);
      expect((await user.get('/api/tickets')).body.data.pagination.total).toBe(0);
    }
    expect((await agent.patch(url, { status: 'open' })).status).toBe(404);
    expect((await employee.post(`${url}/comments`, { message: 'hi' })).status).toBe(404);
    expect((await agent.delete(url)).status).toBe(404);
  });
});
