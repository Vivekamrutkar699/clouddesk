import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fakeServer, reply } from './fakeServer.js';
import { agent, employee, makeStats, renderApp, session } from './fixtures.jsx';

// A factory that throws makes `import()` of these modules fail, like a chart file that
// cannot be downloaded (lost connection, or an old file removed by a new deployment).
vi.mock('../components/dashboard/DashboardCharts.jsx', () => {
  throw new Error('Failed to fetch dynamically imported module');
});
vi.mock('../components/dashboard/AnalyticsCharts.jsx', () => {
  throw new Error('Failed to fetch dynamically imported module');
});

// React logs a caught render error; keep the test output readable.
vi.spyOn(console, 'error').mockImplementation(() => {});

const open = (user, path) => {
  fakeServer({ ...session(user), 'GET /dashboard/stats': reply(makeStats()) });
  renderApp(path);
};

describe('when the chart files cannot be loaded', () => {
  it('keeps the dashboard figures and recent tickets, and explains what went wrong', async () => {
    open(employee, '/');

    expect(await screen.findByText('Charts could not be loaded')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
    expect(screen.getByText('Total tickets')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'VPN keeps dropping' })).toBeInTheDocument();
  });

  it('keeps the analytics summaries', async () => {
    open(agent, '/analytics');

    expect(await screen.findByText('Charts could not be loaded')).toBeInTheDocument();
    expect(screen.getByText('Resolution rate')).toBeInTheDocument();
  });

  it('keeps the menu, so the user can still move to another page', async () => {
    open(employee, '/');

    await screen.findByText('Charts could not be loaded');
    expect(screen.getByRole('link', { name: 'My Tickets' })).toBeInTheDocument();
  });
});
