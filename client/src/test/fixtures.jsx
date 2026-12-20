import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';
import { failure, reply } from './fakeServer.js';

export const employee = { id: 'e'.repeat(24), name: 'Asha Employee', email: 'asha@example.test', role: 'employee', createdAt: '2026-01-05T10:00:00.000Z' };
export const agent = { id: 'a'.repeat(24), name: 'Gina Agent', email: 'gina@example.test', role: 'agent', createdAt: '2026-01-05T10:00:00.000Z' };

export const TICKET_ID = 'c'.repeat(24);

export const makeTicket = (overrides) => ({
  id: TICKET_ID,
  reference: 'CD-CCCCCC',
  title: 'VPN keeps dropping',
  description: 'Disconnects every ten minutes.',
  type: 'incident',
  category: 'network',
  priority: 'high',
  status: 'open',
  createdBy: employee,
  assignedTo: null,
  resolution: null,
  resolvedAt: null,
  createdAt: '2026-12-01T09:00:00.000Z',
  updatedAt: '2026-12-01T09:00:00.000Z',
  comments: [],
  activity: [
    { id: 'act1', actor: employee, action: 'created', previousValue: null, newValue: 'open', timestamp: '2026-12-01T09:00:00.000Z' },
  ],
  ...overrides,
});

export const page = (tickets, overrides) =>
  reply({
    tickets,
    pagination: { page: 1, limit: 10, total: tickets.length, totalPages: tickets.length ? 1 : 0, ...overrides },
  });

export const makeStats = (overrides) => ({
  totals: { total: 7, open: 4, inProgress: 2, resolved: 1 },
  byStatus: [
    { key: 'open', count: 4 },
    { key: 'in_progress', count: 2 },
    { key: 'resolved', count: 1 },
  ],
  byPriority: [
    { key: 'low', count: 1 },
    { key: 'medium', count: 3 },
    { key: 'high', count: 2 },
    { key: 'critical', count: 1 },
  ],
  byCategory: [
    { key: 'hardware', count: 1 },
    { key: 'software', count: 0 },
    { key: 'network', count: 5 },
    { key: 'access', count: 1 },
    { key: 'other', count: 0 },
  ],
  daily: {
    timezone: 'UTC',
    days: [0, 1, 0, 0, 2, 0, 3].map((count, i) => ({ date: `2026-12-${15 + i}`, count })),
  },
  recentTickets: [makeTicket()],
  ...overrides,
});

export const emptyStats = () => {
  const stats = makeStats({ totals: { total: 0, open: 0, inProgress: 0, resolved: 0 }, recentTickets: [] });
  for (const list of [stats.byStatus, stats.byPriority, stats.byCategory, stats.daily.days]) {
    list.forEach((entry) => (entry.count = 0));
  }
  return stats;
};

// The routes for a signed-in (or signed-out) visitor.
export const session = (user) => ({
  'GET /auth/me': user
    ? reply({ user })
    : failure(401, 'UNAUTHENTICATED', 'Please log in to continue'),
});

export function renderApp(path = '/') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

export const type = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
export const press = (name) => fireEvent.click(screen.getByRole('button', { name }));
