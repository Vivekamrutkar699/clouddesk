import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { Ticket } from '../src/models/Ticket.js';
import { clearTestDatabase, connectTestDatabase, disconnectDatabase } from './helpers/db.js';
import { holdAfterLoad } from './helpers/race.js';
import { createTicket, signIn } from './helpers/tickets.js';

// Two real requests that overlap. The "stale" one has loaded the ticket and is held;
// the "winner" then completes; releasing the stale one makes it save over a changed ticket.
// Nothing here waits for time to pass, so the outcome is the same on every run.
const app = createApp();
const CONFLICT_MESSAGE = 'Someone else changed this ticket. Reload it and try again.';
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

const stored = () => Ticket.findById(ticket.id);
const actions = (doc) => doc.activity.map((entry) => entry.action);

async function expectConflict(stale) {
  stale.release();
  const res = await stale.response;

  expect(res.status).toBe(409);
  expect(res.body).toEqual({
    success: false,
    error: { code: 'TICKET_CONFLICT', message: CONFLICT_MESSAGE },
  });
}

describe('two agents changing the same ticket at once', () => {
  it('refuses the stale save and keeps only the change that was saved first', async () => {
    const stale = await holdAfterLoad(() => agent.patch(url, { status: 'in_progress' }));
    const winner = await secondAgent.patch(url, { priority: 'critical' });
    expect(winner.status).toBe(200);

    await expectConflict(stale);

    const doc = await stored();
    expect(doc).toMatchObject({ priority: 'critical', status: 'open' });
    expect(actions(doc)).toEqual(['created', 'priority_changed']);
    expect(doc.activity[1]).toMatchObject({ previousValue: 'medium', newValue: 'critical' });
    expect(String(doc.activity[1].actor)).toBe(secondAgent.id);
  });

  it('does not let the stale save win when both set the same field', async () => {
    const stale = await holdAfterLoad(() => agent.patch(url, { priority: 'low' }));
    expect((await secondAgent.patch(url, { priority: 'high' })).status).toBe(200);

    await expectConflict(stale);

    const doc = await stored();
    expect(doc.priority).toBe('high');
    expect(doc.activity.map((e) => [e.action, e.previousValue, e.newValue])).toEqual([
      ['created', null, 'open'],
      ['priority_changed', 'medium', 'high'],
    ]);
  });

  it('keeps one consistent resolution, and a retry on the fresh ticket succeeds', async () => {
    const stale = await holdAfterLoad(() =>
      agent.patch(url, { status: 'resolved', resolution: 'Fix A' }),
    );
    const winner = await secondAgent.patch(url, { status: 'resolved', resolution: 'Fix B' });
    expect(winner.status).toBe(200);
    const { resolvedAt } = winner.body.data.ticket;

    await expectConflict(stale);

    let doc = await stored();
    expect(doc).toMatchObject({ status: 'resolved', resolution: 'Fix B' });
    expect(doc.resolvedAt.toISOString()).toBe(resolvedAt);
    expect(actions(doc)).toEqual(['created', 'status_changed', 'resolution_changed']);

    // The loser reloads and sends its change again: it now applies to the current ticket.
    const retry = await agent.patch(url, { status: 'resolved', resolution: 'Fix A' });
    expect(retry.status).toBe(200);
    doc = await stored();
    expect(doc.resolution).toBe('Fix A');
    expect(doc.resolvedAt.toISOString()).toBe(resolvedAt);
    expect(doc.activity.at(-1)).toMatchObject({
      action: 'resolution_changed',
      previousValue: 'Fix B',
      newValue: 'Fix A',
    });
    expect(doc.activity).toHaveLength(4);
  });
});

describe('an update and a delete at once', () => {
  it('refuses the update when the delete was saved first', async () => {
    const stale = await holdAfterLoad(() => agent.patch(url, { priority: 'critical' }));
    expect((await secondAgent.delete(url)).status).toBe(200);

    await expectConflict(stale);

    const doc = await stored();
    expect(doc.deletedAt).toBeInstanceOf(Date);
    expect(doc.priority).toBe('medium');
    expect(actions(doc)).toEqual(['created', 'deleted']);
  });

  it('refuses the delete when the update was saved first, leaving a visible ticket', async () => {
    const stale = await holdAfterLoad(() => agent.delete(url));
    expect((await secondAgent.patch(url, { priority: 'high' })).status).toBe(200);

    await expectConflict(stale);

    const doc = await stored();
    expect(doc.deletedAt).toBeNull();
    expect(actions(doc)).toEqual(['created', 'priority_changed']);
    const visible = await agent.get(url);
    expect(visible.status).toBe(200);
    expect(visible.body.data.ticket.priority).toBe('high');
  });
});

describe('comments next to an update', () => {
  it('keeps both: a comment never causes a conflict and is not lost by the later save', async () => {
    const stale = await holdAfterLoad(() => agent.patch(url, { priority: 'high' }));
    const comment = await employee.post(`${url}/comments`, { message: 'Still broken' });
    expect(comment.status).toBe(201);

    stale.release();
    const update = await stale.response;

    expect(update.status).toBe(200);
    const doc = await stored();
    expect(doc.priority).toBe('high');
    expect(doc.comments.map((c) => c.message)).toEqual(['Still broken']);
    expect(String(doc.comments[0].author)).toBe(employee.id);
    expect(actions(doc)).toEqual(['created', 'priority_changed']);
  });

  it('stores every one of several simultaneous comments with the right author', async () => {
    const senders = [employee, agent, secondAgent, employee, agent];
    const results = await Promise.all(
      senders.map((who, i) => who.post(`${url}/comments`, { message: `Comment ${i}` })),
    );

    expect(results.map((res) => res.status)).toEqual(Array(5).fill(201));
    const doc = await stored();
    expect(doc.comments).toHaveLength(5);
    for (const [i, who] of senders.entries()) {
      const match = doc.comments.find((c) => c.message === `Comment ${i}`);
      expect(String(match.author)).toBe(who.id);
    }
  });

  it('lets exactly one of three simultaneous comments take the last slot', async () => {
    const full = Array.from({ length: 499 }, () => ({ author: employee.id, message: 'm' }));
    await Ticket.updateOne({ _id: ticket.id }, { $set: { comments: full } });

    const results = await Promise.all(
      [employee, agent, secondAgent].map((who) => who.post(`${url}/comments`, { message: 'last' })),
    );

    expect(results.map((res) => res.status).sort()).toEqual([201, 409, 409]);
    for (const res of results.filter((r) => r.status === 409)) {
      expect(res.body.error.code).toBe('COMMENT_LIMIT');
    }
    expect((await stored()).comments).toHaveLength(500);
  });
});
