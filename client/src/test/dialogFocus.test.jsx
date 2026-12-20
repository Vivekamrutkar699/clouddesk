import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeServer, reply } from './fakeServer.js';
import { agent, employee, makeStats, makeTicket, renderApp, session, TICKET_ID } from './fixtures.jsx';

// Keyboard users must land back where they were when a dialog closes.
// A browser moves focus into the dialog; React then removes the dialog, and without help
// focus falls back to the top of the page.

describe('focus after a dialog closes', () => {
  it('returns to the menu button when the mobile menu is closed', async () => {
    fakeServer({ ...session(employee), 'GET /dashboard/stats': reply(makeStats()) });
    renderApp('/');

    const opener = await screen.findByRole('button', { name: 'Open menu' });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Close menu' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('returns to the Delete button when the confirmation is cancelled', async () => {
    fakeServer({
      ...session(agent),
      [`GET /tickets/${TICKET_ID}`]: reply({ ticket: makeTicket() }),
      'GET /users/agents': reply({ agents: [agent] }),
    });
    renderApp(`/tickets/${TICKET_ID}`);

    const opener = await screen.findByRole('button', { name: 'Delete ticket' });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete ticket' })).toHaveFocus();
  });
});
