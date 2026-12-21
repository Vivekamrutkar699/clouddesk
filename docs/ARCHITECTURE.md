# Architecture

Development:
```
Browser ──> Vite dev server :5173 ──/api proxy──> Express :4000 ──> MongoDB
```

Production (`npm run build`, then `npm start`):
```
Browser ──> Express :4000 ──> MongoDB
              ├ /api/*  the API
              └ the rest: files from client/dist, or index.html for React Router paths
```

## Request flow

```
helmet → JSON parser → cookie parser → no-store header and CSRF check (/api only) → route
  → rate limit (login and register) → Zod validation → controller → service → Mongoose
  → errors go to one central error handler
```

Order in `app.js`: API routers, then a JSON 404 for any other `/api/...` path, then (production
only) `middleware/frontend.js`, then the general JSON 404. The frontend part serves `/assets`
with long caching (file names contain a hash), other files in `client/dist`, and `index.html`
for GET and HEAD requests whose last path segment has no dot. A missing file such as
`/assets/old.js` is a 404, never the page. `server.js` refuses to start in production without
`client/dist/index.html`. The browser uses one origin, so the relative `/api` URL, the cookie
and the CSRF check work as in development; `CLIENT_ORIGIN` must be that origin.

## Authentication
1. Register or login: the password is hashed or compared with bcrypt (12 rounds).
2. The server signs a JWT holding only the user id and sends it as an HttpOnly, SameSite=Lax cookie.
3. `requireAuth` verifies the token and loads the user from MongoDB on every request.
4. `requireRole` then checks the role taken from the database, not from the token.

Limitation: tokens are stateless. Logout only clears the browser's cookie, so a copied token
keeps working until it expires (`JWT_EXPIRES_IN`). Revoking it would need server-side state,
such as a token version on the user checked by `requireAuth`.

## Ticket lifecycle

```
create ──> open <──> in_progress
             \          /
              resolved   (needs a resolution; reopen to open or in_progress)
```

- Any status can move to any other. Only agents change status.
- Resolving sets `resolvedAt`; the resolution must be sent in the same request.
- Reopening clears `resolvedAt` and `resolution`. The old text remains in `activity`.
- Each real change to status, priority, assignment or resolution adds an `activity` entry
  (actor, action, previous value, new value, time). Comments are listed separately.
- Deleting sets `deletedAt`. The record stays but no request can reach it.

## Ticket authorization
- `visibleTo(user)` in `ticket.service.js` is the one rule used by every ticket query.
- Another employee's ticket returns 404, the same as a missing one.
- Agent-only routes use `requireRole('agent')` and return 403.
- `optimisticConcurrency` turns two overlapping updates, or an update and a delete, into a 409 for
  the one that saves second.
- Comments are added with one atomic `updateOne`, so they never conflict with an update.

Two limitations:
- The version is not sent to the client, so a `PATCH` from an out-of-date screen is accepted and can
  overwrite newer values. The interface re-reads the ticket before saving, which narrows the window.
- A `PATCH` response is built from the copy loaded at the start of the request. A comment added in
  between is stored but missing from that response until the ticket is read again.

## Frontend

```
main.jsx (BrowserRouter)
 └ App: ToastProvider → AuthProvider → routes
    SessionGate (waits for GET /auth/me)
     ├ GuestRoute: login, register
     └ ProtectedRoute → AppLayout (sidebar, header) → pages
pages → components → api/*.js → Axios client → /api
```

- The session is only the HttpOnly cookie. `AuthProvider` holds the user in memory.
- A 401 from any request except login and `/auth/me` returns the user to the login page.
- `useLoad` loads data and ignores responses that arrive out of date.
- Route guards and hidden controls are for usability; the server enforces permissions.

## Dashboard statistics
`services/dashboard.service.js` runs two queries, both filtered by `visibleTo(user)`:

1. One aggregation: `$match` the visible tickets, then `$facet` into counts by status,
   priority, category, and creation day (last 7 UTC days only).
2. A `find` for the five newest tickets.

The service adds the zero entries MongoDB does not return. The total is the sum of the status
counts, so they cannot disagree. Recharts is loaded only when charts are shown.

## Database
- `server.js` connects and builds indexes before it starts listening, and exits if it cannot.
  The message says which of the two failed, and never includes the connection string.
- `users.email` has a unique index, which also stops two simultaneous registrations.
- On `SIGINT` or `SIGTERM` (`config/lifecycle.js`) the server stops accepting requests, lets running
  ones finish, closes the database connection and exits. After 10 seconds it exits anyway.
  A port that is already in use is reported in one sentence instead of a stack trace.
- Login and registration have separate in-memory rate limits (20 per 15 minutes per IP address).
  Login counts only failed attempts.
- Every `/api` response carries `Cache-Control: no-store`, so personal data is not kept by browsers
  or proxies. Files under `/assets` are the only long-cached responses.
- Deferred: logging of connection loss and recovery.

## Configuration
`config/env.js` validates the environment at startup and stops with the names of the invalid
variables, without printing their values.
