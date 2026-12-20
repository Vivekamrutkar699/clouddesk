import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Ticket } from '../src/models/Ticket.js';
import { User } from '../src/models/User.js';
import { getStats } from '../src/services/dashboard.service.js';
import { DEMO_TICKETS, demoTicketId, seedDemoTickets } from '../src/services/demoTickets.service.js';
import { clearTestDatabase, connectTestDatabase, disconnectDatabase } from './helpers/db.js';

const NOW = new Date('2026-05-20T15:00:00.000Z');
const emails = { agentEmail: 'agent@example.test', employeeEmail: 'employee@example.test' };
const seed = (overrides) => seedDemoTickets({ nodeEnv: 'development', now: NOW, ...emails, ...overrides });
let agent;
let employee;

beforeAll(connectTestDatabase);
afterAll(disconnectDatabase);
beforeEach(async () => {
  await clearTestDatabase();
  agent = await User.create({ name: 'Demo Agent', email: emails.agentEmail, passwordHash: 'x', role: 'agent' });
  employee = await User.create({ name: 'Demo Employee', email: emails.employeeEmail, passwordHash: 'x' });
});

describe('demo tickets', () => {
  it('creates a varied set within the last seven days', async () => {
    expect(await seed()).toEqual({ created: DEMO_TICKETS.length, existing: 0 });
    const tickets = await Ticket.find();

    for (const field of ['type', 'category', 'priority', 'status']) {
      const expected = { type: 2, category: 5, priority: 4, status: 3 }[field];
      expect(new Set(tickets.map((t) => t[field])).size).toBe(expected);
    }
    expect(tickets.some((t) => t.assignedTo) && tickets.some((t) => !t.assignedTo)).toBe(true);
    expect(tickets.some((t) => t.comments.length > 0)).toBe(true);
    const stats = await getStats(agent, NOW);
    expect(stats.daily.days.reduce((sum, d) => sum + d.count, 0)).toBe(DEMO_TICKETS.length);
    const own = await getStats(employee, NOW);
    expect(own.totals.total).toBe(DEMO_TICKETS.filter((t) => t.by === 'employee').length);
  });

  it.each([NOW, new Date('2026-05-20T00:00:30.000Z')])(
    'keeps resolution fields and history consistent when seeded at %s',
    async (now) => {
      await seed({ now });

      for (const ticket of await Ticket.find()) {
        const resolved = ticket.status === 'resolved';
        expect(Boolean(ticket.resolution)).toBe(resolved);
        expect(Boolean(ticket.resolvedAt)).toBe(resolved);
        expect(ticket.activity[0].action).toBe('created');
        const times = [ticket.createdAt, ...ticket.activity.map((a) => a.timestamp), ticket.updatedAt];
        expect(times.every((time) => time >= ticket.createdAt && time <= now)).toBe(true);
        const lastStatus = ticket.activity.filter((a) => ['created', 'status_changed'].includes(a.action)).at(-1);
        expect(lastStatus.newValue).toBe(ticket.status);
      }
    },
  );

  it('can be run again without duplicating, restoring or overwriting anything', async () => {
    await seed();
    const mine = await Ticket.create({
      title: 'My own ticket', description: 'Not demo data.', type: 'incident', category: 'other', createdBy: employee.id,
    });
    await Ticket.updateOne({ _id: demoTicketId(0) }, { title: 'Edited by an agent' });
    await Ticket.updateOne({ _id: demoTicketId(1) }, { deletedAt: NOW });

    const second = await seed({ now: new Date('2026-06-01T10:00:00.000Z') });

    expect(second).toEqual({ created: 0, existing: DEMO_TICKETS.length });
    expect(await Ticket.countDocuments()).toBe(DEMO_TICKETS.length + 1);
    expect((await Ticket.findById(demoTicketId(0))).title).toBe('Edited by an agent');
    expect((await Ticket.findById(demoTicketId(1))).deletedAt).toEqual(NOW);
    expect((await Ticket.findById(mine._id)).title).toBe('My own ticket');
  });

  it.each(['production', 'test', undefined])('refuses when NODE_ENV is %s', async (nodeEnv) => {
    await expect(seed({ nodeEnv })).rejects.toThrow('NODE_ENV=development');
    expect(await Ticket.countDocuments()).toBe(0);
  });

  it('needs the demo accounts first', async () => {
    await User.deleteMany({});

    await expect(seed()).rejects.toThrow('Seed the demo accounts');
  });
});
