import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeServer, failure, reply } from './fakeServer.js';
import { agent, employee, makeTicket, page, press, renderApp, session, TICKET_ID, type } from './fixtures.jsx';

const url = `/tickets/${TICKET_ID}`;
const GET = `GET ${url}`;
const PATCH = `PATCH ${url}`;
const agents = { 'GET /users/agents': reply({ agents: [agent] }) };
const show = (ticket) => reply({ ticket });

// An agent on the ticket page, once the management form has loaded.
async function openAsAgent(routes, ticket = makeTicket()) {
  const server = fakeServer({ ...session(agent), ...agents, [GET]: show(ticket), ...routes });
  renderApp(url);
  await screen.findByLabelText('Assignee');
  return server;
}

describe('viewing a ticket', () => {
  it('shows the details, comments, resolution and history', async () => {
    const ticket = makeTicket({
      status: 'resolved',
      resolution: 'Updated the client.',
      resolvedAt: '2026-12-02T09:00:00.000Z',
      assignedTo: agent,
      comments: [{ id: 'c1', author: agent, message: 'Looking now', createdAt: '2026-12-01T10:00:00.000Z' }],
      activity: [
        { id: 'a2', actor: agent, action: 'status_changed', previousValue: 'open', newValue: 'in_progress', timestamp: '2026-12-01T11:00:00.000Z' },
      ],
    });
    fakeServer({ ...session(employee), [GET]: show(ticket) });
    renderApp(url);

    expect(await screen.findByRole('heading', { level: 1, name: ticket.title })).toBeInTheDocument();
    for (const text of ['CD-CCCCCC', 'Disconnects every ten minutes.', 'Updated the client.', 'Looking now', 'Network', 'Incident']) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.getByText(/changed status from Open to In progress/)).toBeInTheDocument();
  });

  it('gives employees no management controls and never asks for agents', async () => {
    const server = fakeServer({ ...session(employee), [GET]: show(makeTicket()) });
    renderApp(url);
    await screen.findByRole('heading', { level: 1 });

    expect(screen.queryByText('Manage ticket')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete ticket/ })).not.toBeInTheDocument();
    expect(server.sent('GET /users/agents')).toHaveLength(0);
  });

  it.each([
    [404, 'TICKET_NOT_FOUND'],
    [400, 'INVALID_ID'],
  ])('treats a %i as a missing ticket', async (status, code) => {
    fakeServer({ ...session(employee), [GET]: failure(status, code, 'Ticket not found') });
    renderApp(url);

    expect(await screen.findByRole('heading', { name: 'Ticket not found' })).toBeInTheDocument();
  });

  it('adds a comment', async () => {
    const server = fakeServer({
      ...session(employee),
      [GET]: show(makeTicket()),
      [`POST ${url}/comments`]: show(
        makeTicket({ comments: [{ id: 'c1', author: employee, message: 'Again today', createdAt: '2026-12-02T10:00:00.000Z' }] }),
      ),
    });
    renderApp(url);
    await screen.findByLabelText('Add a comment');

    press('Post comment');
    expect(screen.getByText('Write a comment first')).toBeInTheDocument();

    type('Add a comment', 'Again today');
    press('Post comment');
    expect(await screen.findByRole('heading', { name: 'Comments (1)' })).toBeInTheDocument();
    expect(screen.getByLabelText('Add a comment')).toHaveValue('');
    expect(server.sent(`POST ${url}/comments`)[0].body).toEqual({ message: 'Again today' });
  });
});

describe('agent actions', () => {
  it('sends only the fields that changed', async () => {
    const server = await openAsAgent({ [PATCH]: show(makeTicket({ priority: 'critical', assignedTo: agent })) });
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();

    type('Priority', 'critical');
    type('Assignee', agent.id);
    press('Save changes');

    expect(await screen.findByText('Ticket updated')).toBeInTheDocument();
    expect(server.sent(PATCH)[0].body).toEqual({ priority: 'critical', assignedTo: agent.id });
  });

  it('requires a resolution to resolve', async () => {
    const server = await openAsAgent({ [PATCH]: show(makeTicket({ status: 'resolved', resolution: 'Fixed it', resolvedAt: '2026-12-02T09:00:00.000Z' })) });
    type('Status', 'resolved');
    press('Save changes');
    expect(screen.getByText('A resolution is required to resolve a ticket')).toBeInTheDocument();
    expect(server.sent(PATCH)).toHaveLength(0);

    type('Resolution', 'Fixed it');
    press('Save changes');
    await screen.findByText('Ticket updated');
    expect(server.sent(PATCH)[0].body).toEqual({ status: 'resolved', resolution: 'Fixed it' });
  });

  it('reopens without sending the old resolution', async () => {
    const resolved = makeTicket({ status: 'resolved', resolution: 'Fixed it', resolvedAt: '2026-12-02T09:00:00.000Z' });
    const server = await openAsAgent({ [PATCH]: show(makeTicket()) }, resolved);
    type('Status', 'open');
    expect(screen.getByText(/Reopening clears the resolution/)).toBeInTheDocument();
    press('Save changes');

    await screen.findByText('Ticket updated');
    expect(server.sent(PATCH)[0].body).toEqual({ status: 'open' });
  });

  it('does not overwrite a ticket that changed since the page loaded', async () => {
    let current = makeTicket();
    const server = await openAsAgent({ [GET]: () => show(current) });
    current = makeTicket({ priority: 'low' });
    type('Status', 'in_progress');
    press('Save changes');

    expect(await screen.findByRole('alert')).toHaveTextContent('Nothing was saved');
    expect(server.sent(PATCH)).toHaveLength(0);

    press(/Reload latest version/);
    await waitFor(() => expect(screen.getByLabelText('Priority')).toHaveValue('low'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('reports a 409 without retrying and offers a reload', async () => {
    const server = await openAsAgent({
      [PATCH]: failure(409, 'TICKET_CONFLICT', 'Someone else changed this ticket. Reload it and try again.'),
    });
    type('Status', 'in_progress');
    press('Save changes');

    expect(await screen.findByRole('alert')).toHaveTextContent('Someone else changed this ticket');
    expect(screen.getByRole('button', { name: /Reload latest version/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    expect(server.sent(PATCH)).toHaveLength(1);
  });

  it.each([
    [403, 'You do not have permission to do that', undefined],
    [400, 'Please check the submitted fields', [{ field: 'assignedTo', message: 'Tickets can only be assigned to a support agent' }]],
  ])('shows a %i from the server', async (status, message, details) => {
    await openAsAgent({ [PATCH]: failure(status, 'X', message, details) });
    type('Assignee', agent.id);
    press('Save changes');

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    if (details) expect(screen.getByText(details[0].message)).toBeInTheDocument();
  });

  it('deletes only after confirmation', async () => {
    const server = await openAsAgent({ [`DELETE ${url}`]: reply(null), 'GET /tickets': page([]) });
    press(/Delete ticket/);
    press('Cancel');
    expect(server.sent(`DELETE ${url}`)).toHaveLength(0);

    press(/Delete ticket/);
    const dialog = screen.getByRole('dialog', { name: 'Delete CD-CCCCCC?' });
    within(dialog).getByRole('button', { name: 'Delete ticket' }).click();

    expect(await screen.findByRole('heading', { level: 1, name: 'All Tickets' })).toBeInTheDocument();
    expect(server.sent(`DELETE ${url}`)).toHaveLength(1);
    expect(screen.getByText('CD-CCCCCC deleted')).toBeInTheDocument();
  });
});
