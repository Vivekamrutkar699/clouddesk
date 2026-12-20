import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeServer, failure, reply } from './fakeServer.js';
import { agent, employee, makeTicket, page, press, renderApp, session, TICKET_ID, type } from './fixtures.jsx';

const lastParams = (server) => server.sent('GET /tickets').at(-1).params;

describe('ticket list', () => {
  it('shows a skeleton, then tickets and the count from the API', async () => {
    fakeServer({ ...session(agent), 'GET /tickets': page([makeTicket()], { total: 23, totalPages: 3 }) });
    renderApp('/tickets');

    expect(await screen.findByRole('status', { name: 'Loading tickets' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'VPN keeps dropping' })).toHaveAttribute('href', `/tickets/${TICKET_ID}`);
    expect(screen.getByText('23 tickets')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Requester' })).toBeInTheDocument();
  });

  it('sends every filter and the sort order to the API', async () => {
    const server = fakeServer({ ...session(employee), 'GET /tickets': page([]) });
    renderApp('/tickets');
    expect(await screen.findByText('No tickets yet')).toBeInTheDocument();

    type('Status', 'resolved');
    type('Priority', 'critical');
    type('Category', 'access');
    type('Type', 'service_request');
    type('Sort by', '-priority');

    await waitFor(() =>
      expect(lastParams(server)).toEqual({
        status: 'resolved',
        priority: 'critical',
        category: 'access',
        type: 'service_request',
        sort: '-priority',
        page: 1,
        limit: 10,
      }),
    );
    expect(await screen.findByText('No matching tickets')).toBeInTheDocument();

    press('Clear filters');
    await waitFor(() => expect(lastParams(server)).toEqual({ page: 1, limit: 10 }));
  });

  it('searches once typing pauses', async () => {
    const server = fakeServer({ ...session(employee), 'GET /tickets': page([]) });
    renderApp('/tickets');
    await screen.findByText('No tickets yet');
    const box = screen.getByRole('searchbox');
    fireEvent.change(box, { target: { value: 'vp' } });
    fireEvent.change(box, { target: { value: 'vpn' } });

    await waitFor(() => expect(lastParams(server).search).toBe('vpn'));
    expect(server.sent('GET /tickets')).toHaveLength(2);
  });

  it('moves between pages and resets to page 1 when a filter changes', async () => {
    const server = fakeServer({
      ...session(employee),
      'GET /tickets': ({ params }) => page([makeTicket()], { page: params.page, total: 15, totalPages: 2 }),
    });
    renderApp('/tickets');
    await screen.findByText('Page 1 of 2');
    press(/Next/);
    expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument();

    type('Status', 'open');
    await waitFor(() => expect(lastParams(server)).toMatchObject({ status: 'open', page: 1 }));
  });

  it('ignores address-bar values the API would reject', async () => {
    const server = fakeServer({ ...session(employee), 'GET /tickets': page([]) });
    renderApp('/tickets?status=deleted&page=-4&sort=passwordHash&createdBy=x');
    await screen.findByText('No tickets yet');

    expect(lastParams(server)).toEqual({ page: 1, limit: 10 });
  });

  it('shows an error and can retry', async () => {
    let working = false;
    fakeServer({
      ...session(employee),
      'GET /tickets': () => (working ? page([makeTicket()]) : failure(500, 'INTERNAL_ERROR', 'Something went wrong')),
    });
    renderApp('/tickets');

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    working = true;
    press('Try again');
    expect(await screen.findByRole('link', { name: 'VPN keeps dropping' })).toBeInTheDocument();
  });
});

describe('creating a ticket', () => {
  const fill = () => {
    type('Title', ' Printer jam ');
    type('Description', 'Paper is stuck.');
    type('Type', 'incident');
    type('Category', 'hardware');
  };
  const open = async (routes) => {
    const server = fakeServer({ ...session(employee), ...routes });
    renderApp('/tickets/new');
    await screen.findByRole('heading', { name: 'Create Ticket' });
    return server;
  };

  it('requires the fields', async () => {
    const server = await open({});
    press('Create ticket');

    for (const message of ['Title must be at least 3 characters', 'Description is required', 'Choose a type', 'Choose a category']) {
      expect(screen.getByText(message, { selector: 'p' })).toBeInTheDocument();
    }
    expect(server.sent('POST /tickets')).toHaveLength(0);
  });

  it('submits once, then opens the new ticket', async () => {
    let finish;
    const server = await open({
      'POST /tickets': () => new Promise((resolve) => (finish = resolve)),
      [`GET /tickets/${TICKET_ID}`]: reply({ ticket: makeTicket({ title: 'Printer jam' }) }),
    });
    fill();
    const form = screen.getByRole('button', { name: 'Create ticket' }).closest('form');
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => expect(screen.getByRole('button', { name: 'Create ticket' })).toBeDisabled());
    finish(reply({ ticket: makeTicket() }, 201));

    expect(await screen.findByRole('heading', { level: 1, name: 'Printer jam' })).toBeInTheDocument();
    expect(screen.getByText('CD-CCCCCC created')).toBeInTheDocument();
    expect(server.sent('POST /tickets')).toHaveLength(1);
    expect(server.sent('POST /tickets')[0].body).toEqual({
      title: 'Printer jam',
      description: 'Paper is stuck.',
      type: 'incident',
      category: 'hardware',
      priority: 'medium',
    });
  });

  it('shows field errors from the server and keeps the input', async () => {
    await open({
      'POST /tickets': failure(400, 'VALIDATION_ERROR', 'Please check the submitted fields', [
        { field: 'title', message: 'Title is not acceptable' },
      ]),
    });
    fill();
    press('Create ticket');

    expect(await screen.findByText('Title is not acceptable')).toBeInTheDocument();
    expect(screen.getByLabelText('Description')).toHaveValue('Paper is stuck.');
    expect(screen.getByRole('button', { name: 'Create ticket' })).toBeEnabled();
  });
});
