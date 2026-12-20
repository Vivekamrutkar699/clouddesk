# CloudDesk

IT Incident & Service Request Management System.

> Work in progress: authentication, the ticket API and the web interface are in place. Dashboard statistics and
> analytics are not built yet.
> Full documentation is completed in Phase 7.

## Requirements
- Node.js 22.13 or later
- MongoDB running locally (or a connection string to your own instance)

## Getting started
```bash
npm install
cp server/.env.example server/.env
```

Edit `server/.env` before starting. `JWT_SECRET` must be a random value of at least 32 characters:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

To create the demo accounts, set the six `SEED_*` values (passwords of 8 or more characters), then:

```bash
npm run seed
```

The script skips accounts that already exist, never changes their password or role,
and refuses to run when `NODE_ENV=production`.

```bash
npm run dev
```
Open http://localhost:5173.

`NODE_ENV` is required. `npm run dev` defaults it to `development`. `npm start` runs only in
production: it refuses to start if the shell or `server/.env` sets anything else. A shell value
overrides `.env`, so `$env:NODE_ENV='production'` works with a development `.env`.
`npm run seed` has no default.

## Using the application

| Page | Path | Notes |
| --- | --- | --- |
| Log in, register | `/login`, `/register` | Registration creates employee accounts |
| Dashboard | `/` | Five newest tickets |
| Ticket list | `/tickets` | Search, filters, sorting, pages; filters are kept in the URL |
| Create ticket | `/tickets/new` | |
| Ticket details | `/tickets/:id` | Comments and history; agents also manage and delete |
| Profile | `/profile` | Read only |

Use `http://localhost:5173` exactly: the CSRF check rejects other addresses such as `127.0.0.1`.

## Authentication API

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Create an employee account and log in |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/logout` | Clear the session cookie |
| GET | `/api/auth/me` | Current user |
| GET | `/api/health` | API and database status (503 if the database is down) |

## Ticket API

All routes need a logged-in user. Employees only ever see their own tickets.

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/api/tickets` | all | List, search, filter, sort, paginate |
| POST | `/api/tickets` | all | Create (`title`, `description`, `type`, `category`, optional `priority`) |
| GET | `/api/tickets/:id` | owner or agent | Details, comments and history |
| PATCH | `/api/tickets/:id` | agent | `status`, `priority`, `assignedTo`, `resolution` |
| DELETE | `/api/tickets/:id` | agent | Soft delete |
| POST | `/api/tickets/:id/comments` | owner or agent | Add a comment (`message`) |
| GET | `/api/users/agents` | agent | Possible assignees |

List parameters: `page`, `limit` (1 to 100, default 10), `search` (title and description),
`status`, `priority`, `category`, `type`, and `sort` (`createdAt`, `updatedAt` or `priority`,
with `-` for descending; default `-createdAt`).

POST, PATCH and DELETE requests need a matching `Origin` header and `X-CSRF-Protection: 1`.

## Known limitations
- Logout clears the cookie but cannot revoke a copied token, which stays valid until it expires.
- The rate limit (20 register or login attempts per 15 minutes per IP) is held in memory.
  Behind a reverse proxy, Express's `trust proxy` setting would need configuring.

- Search scans the matching tickets rather than using a text index, and does not match the
  short `CD-XXXXXX` reference.
- Ticket and comment creation are not rate limited. A ticket holds at most 500 comments.
- A ticket's title, description, type and category cannot be edited, comments cannot be changed,
  and a deleted ticket cannot be restored through the API.

- The API does not take a ticket version. The interface re-reads a ticket before saving and
  stops if it changed, which leaves a very small window in which another save can be overwritten.
- `npm start` serves the API only; it does not yet serve the built interface.

## Deferred improvements
- Graceful shutdown: on `SIGINT` or `SIGTERM`, close the HTTP server and disconnect from MongoDB.
- Log MongoDB `disconnected` and `reconnected` events after startup.

## Other commands
```bash
npm test
npm run lint
npm run build
```
