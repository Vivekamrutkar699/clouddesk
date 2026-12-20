# CloudDesk

IT Incident & Service Request Management System.

> Work in progress: the application features are in place. Testing review, final documentation and submission
> preparation remain.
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

With `NODE_ENV=development` it also adds 14 fictional tickets (`CD-5EED01` to `CD-5EED0E`),
dated within the seven days before the first run. They have fixed ids, so running the script
again adds nothing and never changes or restores an existing ticket.

```bash
npm run dev
```
Open http://localhost:5173.

`NODE_ENV` is required. `npm run dev` defaults it to `development`. `npm start` runs only in
production: it refuses to start if the shell or `server/.env` sets anything else. A shell value
overrides `.env`, so `$env:NODE_ENV='production'` works with a development `.env`.
`npm run seed` has no default.

## Running in production

```bash
npm run build
npm start
```

`npm start` serves the built interface and the API from one address (port 4000 unless `PORT` says
otherwise). It stops with a message if `client/dist` does not exist, so build first. Unknown
`/api/...` paths return the JSON 404; other paths without a file ending (such as `/tickets/new`)
return the app, so a page refresh works.

- **`CLIENT_ORIGIN` must be exactly the address people open**, for example
  `https://desk.example.com`, with no path. The CSRF check compares it with the browser's `Origin`
  header, so a wrong value makes every login, registration and other write fail with
  `CSRF_REJECTED`. `server/.env` normally holds the development address (`http://localhost:5173`),
  so set it in the shell for a production run. To try production on your own computer, use
  `http://localhost:4000`.
- `NODE_ENV` must not be `development`: `npm start` refuses it. Remove it from `.env` or set
  `$env:NODE_ENV='production'`.
- In production the session cookie is `Secure`, so a real deployment needs HTTPS. Chrome and
  Firefox also accept it on `http://localhost`; Safari does not.
- Behind a reverse proxy, Express's `trust proxy` setting needs configuring for the rate limit.

## Using the application

| Page | Path | Notes |
| --- | --- | --- |
| Log in, register | `/login`, `/register` | Registration creates employee accounts |
| Dashboard | `/` | Counts, charts and five newest tickets, scoped by role |
| Analytics | `/analytics` | Agents only |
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

## Dashboard API

`GET /api/dashboard/stats` takes no parameters. Employees get figures for their own tickets,
agents for all tickets. Deleted tickets are never counted.

```json
{
  "success": true,
  "data": {
    "totals": { "total": 14, "open": 7, "inProgress": 3, "resolved": 4 },
    "byStatus": [{ "key": "open", "count": 7 }],
    "byPriority": [{ "key": "low", "count": 3 }],
    "byCategory": [{ "key": "hardware", "count": 4 }],
    "daily": { "timezone": "UTC", "days": [{ "date": "2026-12-14", "count": 2 }] },
    "recentTickets": []
  }
}
```

Each list holds every allowed value, zeros included (shortened above). `daily.days` always has
seven entries: today and the six days before it, as **UTC** calendar days. In India (UTC+5:30)
a ticket created before 05:30 counts towards the previous date.

## Known limitations
- Logout clears the cookie but cannot revoke a copied token, which stays valid until it expires.
- The rate limits are held in memory: 20 wrong-password login attempts, and separately 20 registration
  attempts, per 15 minutes per IP address. Correct logins are not counted. Behind a reverse proxy,
  Express's `trust proxy` setting would need configuring, or every user shares one address.

- Search scans the matching tickets rather than using a text index, and does not match the
  short `CD-XXXXXX` reference.
- Ticket and comment creation are not rate limited. A ticket holds at most 500 comments.
- A ticket's title, description, type and category cannot be edited, comments cannot be changed,
  and a deleted ticket cannot be restored through the API.

- The API does not take a ticket version. The interface re-reads a ticket before saving and
  stops if it changed, which leaves a very small window in which another save can be overwritten.
- Graceful shutdown (`SIGINT` and `SIGTERM`: finish open requests, close MongoDB, exit; forced after
  10 seconds) is covered by unit tests. It has not been tried with a real signal on Windows, where
  Node cannot deliver `SIGTERM` to a child process in the same way.
- Missing files under `/assets` return the JSON 404 rather than a plain-text one.

- Chart days are UTC rather than the viewer's time zone.
- The dashboard does not refresh by itself; reopen or reload the page.
- Demo ticket dates are fixed when first created, so a week later the 7-day chart no longer
  shows them.

## Deferred improvements
- Log MongoDB `disconnected` and `reconnected` events after startup.

## Other commands
```bash
npm test
npm run lint
npm run build
```
