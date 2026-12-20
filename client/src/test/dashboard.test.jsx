import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeServer, failure, reply } from './fakeServer.js';
import { agent, emptyStats, employee, makeStats, press, renderApp, session } from './fixtures.jsx';

const STATS = 'GET /dashboard/stats';
const open = (user, path, stats = reply(makeStats())) => {
  const server = fakeServer({ ...session(user), [STATS]: stats });
  renderApp(path);
  return server;
};
// The number shown under a card's label.
const figure = (label) =>
  screen.getByText(label, { selector: 'dt' }).parentElement.querySelector('dd').textContent;
const tableRows = async (name) => {
  // Charts load on demand, which can take a moment the first time.
  const table = await screen.findByRole('table', { name }, { timeout: 5000 });
  return within(table).getAllByRole('row').map((row) => row.textContent);
};

describe('dashboard', () => {
  it('shows a loading state, then the figures from the API', async () => {
    const server = open(employee, '/');

    expect(await screen.findByRole('status', { name: 'Loading dashboard' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'VPN keeps dropping' })).toBeInTheDocument();
    expect(['Total tickets', 'Open', 'In progress', 'Resolved'].map((label) => figure(label))).toEqual(['7', '4', '2', '1']);
    expect(await tableRows('Tickets by status')).toEqual(['Open4', 'In progress2', 'Resolved1']);
    expect(await tableRows('Tickets by priority')).toEqual(['Low1', 'Medium3', 'High2', 'Critical1']);
    expect(await tableRows('Tickets created, last 7 days')).toHaveLength(7);
    expect(screen.getByText('Days are counted in UTC.')).toBeInTheDocument();
    expect(server.sent(STATS)).toHaveLength(1);
    expect(server.sent(STATS)[0].params).toBeUndefined();
  });

  it('shows zeros and an empty state when there are no tickets', async () => {
    open(employee, '/', reply(emptyStats()));

    expect(await screen.findByText('No tickets yet')).toBeInTheDocument();
    expect(figure('Total tickets')).toBe('0');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'New ticket' })).toHaveAttribute('href', '/tickets/new');
  });

  it('shows an error without any figures, and can retry', async () => {
    let working = false;
    open(employee, '/', () => (working ? reply(makeStats()) : failure(500, 'INTERNAL_ERROR', 'Something went wrong')));

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.queryByText('Total tickets')).not.toBeInTheDocument();
    working = true;
    press('Try again');
    expect(await screen.findByText('Total tickets')).toBeInTheDocument();
  });
});

describe('analytics', () => {
  it('is in the menu for agents, with summaries of the real figures', async () => {
    open(agent, '/analytics');

    expect(await tableRows('Tickets by category')).toEqual(['Hardware1', 'Software0', 'Network5', 'Access1', 'Other0']);
    expect(screen.getByRole('link', { name: 'Analytics' })).toHaveAttribute('aria-current', 'page');
    expect(figure('Resolution rate')).toBe('14%1 of 7 tickets resolved');
    expect(figure('Unresolved')).toContain('6');
    expect(figure('High or critical')).toContain('3');
    expect(figure('Created in 7 days')).toBe('60.9 per day on average');
    expect(figure('Most common category')).toBe('Network5 tickets');
  });

  it('handles having nothing to analyse', async () => {
    open(agent, '/analytics', reply(emptyStats()));

    expect(await screen.findByText('Nothing to analyse yet')).toBeInTheDocument();
  });

  it('shows an error from the API', async () => {
    open(agent, '/analytics', failure(500, 'INTERNAL_ERROR', 'Something went wrong'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
  });

  it('is hidden from employees and refused by address, without loading data', async () => {
    const server = open(employee, '/analytics');

    expect(await screen.findByText('You do not have access to this page')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Analytics' })).not.toBeInTheDocument();
    expect(server.sent(STATS)).toHaveLength(0);
  });
});
