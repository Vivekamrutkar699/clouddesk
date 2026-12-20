import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthContext } from '../context/contexts.js';
import { ProtectedRoute } from '../routes/guards.jsx';
import { fakeServer, failure, reply } from './fakeServer.js';
import { agent, emptyStats, employee, makeStats, page, press, renderApp, session, TICKET_ID, type } from './fixtures.jsx';

const heading = (name) => screen.findByRole('heading', { level: 1, name });
const unauthenticated = failure(401, 'UNAUTHENTICATED', 'Please log in to continue');

describe('login', () => {
  it('validates before sending anything', async () => {
    const server = fakeServer(session(null));
    renderApp('/login');
    await heading('Log in');
    press('Log in');

    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(server.sent('POST /auth/login')).toHaveLength(0);
  });

  it("shows the server's message for wrong credentials", async () => {
    fakeServer({
      ...session(null),
      'POST /auth/login': failure(401, 'INVALID_CREDENTIALS', 'Incorrect email or password'),
    });
    renderApp('/login');
    await heading('Log in');
    type('Email', 'asha@example.test');
    type('Password', 'wrong-password');
    press('Log in');

    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password');
    expect(screen.queryByText(/session expired/i)).not.toBeInTheDocument();
  });

  it('signs in with the CSRF header and returns to the requested page', async () => {
    const server = fakeServer({
      ...session(null),
      'POST /auth/login': reply({ user: employee }),
      'GET /tickets': page([]),
    });
    renderApp('/tickets?status=open');
    await heading('Log in');
    type('Email', ' asha@example.test ');
    type('Password', 'Passw0rd-123');
    press('Log in');

    expect(await heading('My Tickets')).toBeInTheDocument();
    const [login] = server.sent('POST /auth/login');
    expect(login.body).toEqual({ email: 'asha@example.test', password: 'Passw0rd-123' });
    expect(login.headers['X-CSRF-Protection']).toBe('1');
    expect(server.sent('GET /tickets')[0].params.status).toBe('open');
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
  });
});

describe('registration', () => {
  it('validates the fields', async () => {
    const server = fakeServer(session(null));
    renderApp('/register');
    await heading('Create your account');
    type('Password', 'short');
    press('Create account');

    expect(screen.getByText('Name must be at least 2 characters')).toBeInTheDocument();
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(server.sent('POST /auth/register')).toHaveLength(0);
  });

  it('sends no role and shows a duplicate email', async () => {
    const server = fakeServer({
      ...session(null),
      'POST /auth/register': failure(409, 'EMAIL_IN_USE', 'An account with this email already exists'),
    });
    renderApp('/register');
    await heading('Create your account');
    type('Full name', 'Asha Employee');
    type('Email', 'asha@example.test');
    type('Password', 'Passw0rd-123');
    press('Create account');

    expect(await screen.findByRole('alert')).toHaveTextContent('already exists');
    expect(Object.keys(server.sent('POST /auth/register')[0].body)).toEqual(['name', 'email', 'password']);
  });
});

describe('session', () => {
  it('shows a loading state, then restores the session', async () => {
    fakeServer({ ...session(employee), 'GET /dashboard/stats': reply(emptyStats()) });
    renderApp('/');

    expect(screen.getByRole('status', { name: 'Restoring your session' })).toBeInTheDocument();
    expect(await heading('Dashboard')).toBeInTheDocument();
    expect(screen.getByText(/Welcome, Asha Employee/)).toBeInTheDocument();
    expect(await screen.findByText('No tickets yet')).toBeInTheDocument();
  });

  it('sends visitors who are not signed in to the login page', async () => {
    fakeServer(session(null));
    renderApp('/profile');

    expect(await heading('Log in')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();
  });

  it('offers a retry, not the login page, when the server is unreachable', async () => {
    let online = false;
    fakeServer({
      'GET /auth/me': () => (online ? reply({ user: employee }) : failure(503, 'X', 'The database is not reachable')),
      'GET /dashboard/stats': reply(emptyStats()),
    });
    renderApp('/');

    expect(await screen.findByRole('alert')).toHaveTextContent('The database is not reachable');
    online = true;
    press('Try again');
    expect(await heading('Dashboard')).toBeInTheDocument();
  });

  it('returns to login with an explanation when the session expires', async () => {
    fakeServer({ ...session(employee), [`GET /tickets/${TICKET_ID}`]: unauthenticated });
    renderApp(`/tickets/${TICKET_ID}`);

    expect(await screen.findByText('Your session expired. Please log in again.')).toBeInTheDocument();
  });

  it('logs out through the API', async () => {
    const server = fakeServer({
      ...session(employee),
      'GET /dashboard/stats': reply(makeStats()),
      'POST /auth/logout': reply(null),
    });
    renderApp('/');
    await heading('Dashboard');
    press('Log out');

    expect(await heading('Log in')).toBeInTheDocument();
    expect(server.sent('POST /auth/logout')).toHaveLength(1);
  });

  it('stays signed in if the server could not end the session', async () => {
    fakeServer({
      ...session(employee),
      'GET /dashboard/stats': reply(emptyStats()),
      'POST /auth/logout': failure(500, 'INTERNAL_ERROR', 'Something went wrong'),
    });
    renderApp('/');
    await heading('Dashboard');
    press('Log out');

    expect(await screen.findByText(/Could not log out/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });
});

describe('navigation and roles', () => {
  it.each([
    [employee, 'My Tickets', 'Employee'],
    [agent, 'All Tickets', 'Support agent'],
  ])('labels the menu for $role', async (user, label, roleName) => {
    fakeServer({ ...session(user), 'GET /tickets': page([]) });
    renderApp('/tickets');
    await heading(label);

    expect(screen.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText(roleName)).toBeInTheDocument();
  });

  it.each([
    ['employee', 'You do not have access to this page'],
    ['agent', 'Agents only content'],
  ])('a role-restricted route shows the right thing to an %s', (role, expected) => {
    render(
      <AuthContext.Provider value={{ user: { role } }}>
        <MemoryRouter>
          <Routes>
            <Route element={<ProtectedRoute role="agent" />}>
              <Route path="/" element={<p>Agents only content</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it('shows the profile from the session', async () => {
    fakeServer(session(agent));
    renderApp('/profile');
    await heading('Profile');

    expect(screen.getByText('gina@example.test')).toBeInTheDocument();
  });

  it('has a not-found page', async () => {
    fakeServer(session(employee));
    renderApp('/nowhere');

    expect(await heading('Page not found')).toBeInTheDocument();
  });
});
