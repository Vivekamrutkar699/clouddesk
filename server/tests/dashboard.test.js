import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Ticket } from '../src/models/Ticket.js';
import { User } from '../src/models/User.js';
import { getStats } from '../src/services/dashboard.service.js';
import { clearTestDatabase, connectTestDatabase, disconnectDatabase } from './helpers/db.js';
import { createTicket, newTicket, signIn } from './helpers/tickets.js';

const app = createApp();
const URL = '/api/dashboard/stats';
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

const counts = (entries) => Object.fromEntries(entries.map((e) => [e.key, e.count]));
const stats = async (user) => (await user.get(URL)).body.data;

describe('access', () => {
  it('requires login', async () => {
    expect((await request(app).get(URL)).status).toBe(401);
  });

  it('refuses parameters such as a user id', async () => {
    const res = await alice.get(`${URL}?createdBy=${bob.id}`);

    expect(res.status).toBe(400);
  });
});

describe('statistics', () => {
  beforeEach(async () => {
    const resolved = await createTicket(alice, { priority: 'high', category: 'network' });
    await agent.patch(`/api/tickets/${resolved.id}`, { status: 'resolved', resolution: 'Done' });
    await createTicket(alice, { priority: 'low', category: 'access' });
    const busy = await createTicket(bob, { priority: 'critical', category: 'network' });
    await agent.patch(`/api/tickets/${busy.id}`, { status: 'in_progress' });
    const removed = await createTicket(bob, { priority: 'critical', category: 'software' });
    await agent.delete(`/api/tickets/${removed.id}`);
  });

  it('counts the whole organisation for agents, without deleted tickets', async () => {
    const data = await stats(agent);

    expect(data.totals).toEqual({ total: 3, open: 1, inProgress: 1, resolved: 1 });
    expect(counts(data.byStatus)).toEqual({ open: 1, in_progress: 1, resolved: 1 });
    expect(counts(data.byPriority)).toEqual({ low: 1, medium: 0, high: 1, critical: 1 });
    expect(counts(data.byCategory)).toEqual({ hardware: 0, software: 0, network: 2, access: 1, other: 0 });
    expect(data.daily.days.reduce((sum, day) => sum + day.count, 0)).toBe(3);
    expect(data.recentTickets).toHaveLength(3);
  });

  it.each([
    ['alice', { total: 2, open: 1, inProgress: 0, resolved: 1 }],
    ['bob', { total: 1, open: 0, inProgress: 1, resolved: 0 }],
  ])("limits every figure to %s's own tickets", async (name, totals) => {
    const user = name === 'alice' ? alice : bob;
    const data = await stats(user);

    expect(data.totals).toEqual(totals);
    for (const list of [data.byPriority, data.byCategory, data.daily.days]) {
      expect(list.reduce((sum, entry) => sum + entry.count, 0)).toBe(totals.total);
    }
    expect(data.recentTickets.every((t) => t.createdBy.id === user.id)).toBe(true);
  });

  it('returns recent tickets without comments, history or password data', async () => {
    const [first] = (await stats(agent)).recentTickets;

    expect(first).not.toHaveProperty('comments');
    expect(first).not.toHaveProperty('activity');
    expect(JSON.stringify(first)).not.toMatch(/passwordHash|deletedAt/);
  });
});

describe('an empty database', () => {
  it('returns zeros for every value and seven empty days', async () => {
    const data = await stats(agent);

    expect(data.totals).toEqual({ total: 0, open: 0, inProgress: 0, resolved: 0 });
    expect(data.byCategory).toHaveLength(5);
    expect([...data.byStatus, ...data.byPriority, ...data.byCategory].every((e) => e.count === 0)).toBe(true);
    expect(data.daily.days).toHaveLength(7);
    expect(data.daily.days.every((day) => day.count === 0)).toBe(true);
    expect(data.recentTickets).toEqual([]);
  });
});

describe('seven-day grouping', () => {
  const add = (createdAt) =>
    new Ticket({ ...newTicket, createdBy: alice.id, createdAt, updatedAt: createdAt }).save({
      timestamps: false,
    });

  it('groups by UTC day, fills gaps and ignores older tickets', async () => {
    await add(new Date('2026-03-03T23:59:59.999Z')); // the day before the window
    await add(new Date('2026-03-04T00:00:00.000Z')); // first moment of the window
    await add(new Date('2026-03-08T23:59:59.999Z'));
    await add(new Date('2026-03-09T00:00:00.000Z'));
    await add(new Date('2026-03-10T08:00:00.000Z'));
    await add(new Date('2026-03-11T00:00:00.000Z')); // tomorrow

    const user = await User.findById(agent.id);
    const data = await getStats(user, new Date('2026-03-10T12:00:00.000Z'));

    expect(data.daily.timezone).toBe('UTC');
    expect(data.daily.days.map((d) => [d.date, d.count])).toEqual([
      ['2026-03-04', 1],
      ['2026-03-05', 0],
      ['2026-03-06', 0],
      ['2026-03-07', 0],
      ['2026-03-08', 1],
      ['2026-03-09', 1],
      ['2026-03-10', 1],
    ]);
    // Older tickets still count towards the totals.
    expect(data.totals.total).toBe(6);
  });
});
