import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeServer } from './fakeServer.js';
import { employee, makeTicket, page, press, renderApp, session } from './fixtures.jsx';

// The address bar can hold anything. These tests open the ticket list with odd addresses
// and check what is sent to the API, what the page shows, and that nothing crashes.
const lastParams = (server) => server.sent('GET /tickets').at(-1).params;
const BASE = { page: 1, limit: 10 };

async function openList(url) {
  const server = fakeServer({ ...session(employee), 'GET /tickets': page([]) });
  renderApp(url);
  expect(await screen.findByText('No tickets yet')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  return server;
}

describe('page numbers in the address', () => {
  it.each([
    ['3', 3],
    ['100000', 100000],
  ])('uses the whole number %s', async (raw, expected) => {
    const server = await openList(`/tickets?page=${raw}`);

    expect(lastParams(server)).toEqual({ ...BASE, page: expected });
  });

  it.each([
    ['not a number', 'abc'],
    ['a decimal', '1.5'],
    ['zero', '0'],
    ['negative', '-1'],
    ['empty', ''],
    ['one more than the server allows', '100001'],
    ['far too large', '99999999999999999999'],
    ['a number followed by text', '2abc'],
    ['NaN', 'NaN'],
    ['Infinity', 'Infinity'],
    ['in exponent form', '1e2'],
    ['in hexadecimal', '0x10'],
    ['with a plus sign', '%2B3'],
    ['with a space', '%204'],
  ])('falls back to page 1 when the page is %s', async (label, raw) => {
    const server = await openList(`/tickets?page=${raw}`);

    expect(lastParams(server)).toEqual(BASE);
  });

  it('shows a clear way back when the page is beyond the last one', async () => {
    const server = fakeServer({
      ...session(employee),
      'GET /tickets': ({ params }) =>
        params.page === 1
          ? page([makeTicket()], { total: 12, totalPages: 2 })
          : page([], { page: params.page, total: 12, totalPages: 2 }),
    });
    renderApp('/tickets?page=5');

    expect(await screen.findByText('Nothing on this page')).toBeInTheDocument();
    expect(screen.getByText('12 tickets')).toBeInTheDocument();
    expect(screen.queryByText('No tickets yet')).not.toBeInTheDocument();

    press('Go to the first page');

    expect(await screen.findByRole('link', { name: 'VPN keeps dropping' })).toBeInTheDocument();
    expect(lastParams(server).page).toBe(1);
  });
});

describe('filters in the address', () => {
  it.each([
    ['status', 'closed'],
    ['status', 'OPEN'],
    ['status', ''],
    ['status', 'open,resolved'],
    ['status', 'constructor'],
    ['status', '__proto__'],
    ['status', 'toString'],
    ['priority', 'urgent'],
    ['priority', 'hasOwnProperty'],
    ['category', 'Hardware'],
    ['type', 'question'],
    ['sort', 'status'],
    ['sort', '-status'],
    ['sort', 'passwordHash'],
    ['sort', 'constructor'],
  ])('ignores %s=%s and shows the unfiltered list', async (name, value) => {
    const server = await openList(`/tickets?${name}=${value}`);

    expect(lastParams(server)).toEqual(BASE);
    expect(screen.getByLabelText('Status')).toHaveValue('');
    expect(screen.getByLabelText('Priority')).toHaveValue('');
    expect(screen.getByLabelText('Sort by')).toHaveValue('-createdAt');
  });

  it('ignores parameters the page does not know, including a bigger page size', async () => {
    const server = await openList('/tickets?limit=500&createdBy=someone&__proto__=1&role=agent');

    expect(lastParams(server)).toEqual(BASE);
  });

  it('keeps every valid filter and shows it as selected', async () => {
    const server = fakeServer({ ...session(employee), 'GET /tickets': page([]) });
    renderApp('/tickets?status=resolved&priority=high&category=network&type=incident&sort=-priority&search=vpn&page=2');
    await screen.findByText('No matching tickets');

    expect(lastParams(server)).toEqual({
      status: 'resolved',
      priority: 'high',
      category: 'network',
      type: 'incident',
      sort: '-priority',
      search: 'vpn',
      page: 2,
      limit: 10,
    });
    expect(screen.getByLabelText('Status')).toHaveValue('resolved');
    expect(screen.getByLabelText('Sort by')).toHaveValue('-priority');
    expect(screen.getByRole('searchbox')).toHaveValue('vpn');
  });

  it('applies only the first of a repeated filter, and shows that one as selected', async () => {
    const server = fakeServer({ ...session(employee), 'GET /tickets': page([]) });
    renderApp('/tickets?status=open&status=resolved');
    await screen.findByText('No matching tickets');

    expect(lastParams(server)).toEqual({ ...BASE, status: 'open' });
    expect(screen.getByLabelText('Status')).toHaveValue('open');
  });
});

describe('search text in the address', () => {
  it('cuts a search longer than the server allows', async () => {
    const server = fakeServer({ ...session(employee), 'GET /tickets': page([]) });
    renderApp(`/tickets?search=${'x'.repeat(150)}`);
    await screen.findByText('No matching tickets');

    expect(lastParams(server).search).toBe('x'.repeat(100));
  });

  it('treats a search of only spaces as no search', async () => {
    const server = await openList('/tickets?search=%20%20%20');

    expect(lastParams(server)).toEqual(BASE);
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });

  it.each([
    ['a broken percent sequence', '%E0%A4%A'],
    ['a lone percent sign', '%'],
    ['an encoded script tag', '%3Cscript%3Ealert(1)%3C%2Fscript%3E'],
    ['a query operator', '%7B%22%24ne%22%3Anull%7D'],
  ])('shows the page and sends plain text for %s', async (label, raw) => {
    const server = fakeServer({ ...session(employee), 'GET /tickets': page([]) });
    renderApp(`/tickets?search=${raw}`);

    expect(await screen.findByText('No matching tickets')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(typeof lastParams(server).search).toBe('string');
    expect(screen.getByRole('heading', { name: 'My Tickets' })).toBeInTheDocument();
  });

  it('can always be cleared with the Clear filters button', async () => {
    const server = fakeServer({ ...session(employee), 'GET /tickets': page([]) });
    renderApp('/tickets?search=%E0%A4%A&status=open');
    await screen.findByText('No matching tickets');

    press('Clear filters');

    await waitFor(() => expect(lastParams(server)).toEqual(BASE));
    expect(await screen.findByText('No tickets yet')).toBeInTheDocument();
  });
});
