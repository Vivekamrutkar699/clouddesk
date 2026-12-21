# CloudDesk

**IT Incident & Service Request Management System.** Employees report incidents and request
services; support agents triage, assign, resolve and analyse them.

Built with the MERN stack (MongoDB, Express, React, Node.js) as the Frigga Cloud Software
Developer Intern technical assessment. How the Frigga CodeZero VS Code Extension was used is
recorded in [docs/CODE0-USAGE.md](docs/CODE0-USAGE.md).

## Contents
[Features](#features) · [Technology](#technology) · [Architecture](#architecture) ·
[Setup](#setup) · [Configuration](#environment-configuration) · [Demo data](#demo-data) ·
[Production](#running-in-production) · [API](#api) · [Testing](#testing) ·
[Screenshots](#screenshots) · [CodeZero evidence](#codezero-development-evidence) · [Limitations](#known-limitations)

## Features

**Employees**
- Register, log in and log out.
- Create incidents and service requests with a category and priority.
- See only their own tickets, search, filter, sort and page through them, and comment.
- A dashboard with counts, charts and recent tickets.

**Support agents**
- See and manage every ticket that has not been deleted.
- Assign tickets to agents, change priority and status, resolve with a written resolution,
  reopen, and soft delete.
- An organisation-wide dashboard and an analytics page.

**Behaviour**
- Every important change is recorded in the ticket's activity history.
- Two overlapping updates to one ticket cannot silently overwrite each other: the second gets `409`.
- Permissions and ownership are enforced on the server, not only hidden in the interface.
- Works on phone and desktop widths, and with the keyboard.

## Technology

| Layer | Used |
| --- | --- |
| Frontend | React 19, Vite 8, Tailwind CSS 4, React Router 7, Axios, Recharts 3, Lucide icons |
| Backend | Node.js, Express 5, Mongoose 9, Zod 4 |
| Database | MongoDB |
| Security | bcrypt, JSON Web Token in an HttpOnly cookie, Helmet, express-rate-limit, CSRF checks |
| Testing | Vitest 4, Supertest, React Testing Library |
| Tooling | npm workspaces, ESLint |

## Architecture

```
Development:  Browser ──> Vite :5173 ──/api──> Express :4000 ──> MongoDB
Production:   Browser ──> Express :4000 (API and built React app) ──> MongoDB
```

A request passes Helmet, body and cookie parsing and the CSRF check, then authentication, role
check, validation, controller, service and Mongoose. Comments and activity history are stored
inside each ticket document. Details are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```
client/   React application (pages, components, api, context, tests)
server/   Express API (routes, controllers, services, models, validators, tests)
docs/     Architecture, testing, CodeZero usage, screenshots
```

## Setup

### Requirements
- Node.js 22.13 or later (verified with 24.14) and npm
- MongoDB, running locally or a connection string to your own instance

### Install and run
Run these from the repository root. They work in PowerShell and in bash.

```bash
git clone https://github.com/Vivekamrutkar699/clouddesk.git
cd clouddesk
npm install
cp server/.env.example server/.env
```

Edit `server/.env`:

1. Set `JWT_SECRET` to a random value of at least 32 characters. This prints one:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
2. Replace the six `SEED_*` placeholders with names, two different email addresses and passwords
   of at least 8 characters.

```bash
npm run seed
npm run dev
```

Open http://localhost:5173 and log in with a seeded account, or register a new employee.
Use `localhost` exactly: the CSRF check rejects other addresses such as `127.0.0.1`.

## Environment configuration

All settings live in `server/.env`, which is ignored by Git. A variable set in the shell
overrides the file.

| Variable | Required | Meaning |
| --- | --- | --- |
| `NODE_ENV` | yes | `development`, `test` or `production`. `npm run dev` and `npm start` fill it in if missing |
| `PORT` | no | API port, default `4000`. The Vite dev proxy expects `4000` |
| `MONGODB_URI` | yes | Application database |
| `MONGODB_TEST_URI` | for tests | A **different** database whose name ends in `_test`. Tests delete its data |
| `JWT_SECRET` | yes | At least 32 random characters |
| `JWT_EXPIRES_IN` | no | Such as `12h` or `1d` (default), at most `365d` |
| `CLIENT_ORIGIN` | yes | The exact address users open, with no path |
| `SEED_AGENT_*`, `SEED_EMPLOYEE_*` | for seeding | `NAME`, `EMAIL` and `PASSWORD` of the two demo accounts |

Startup stops with the names of any invalid variables, without printing their values.

## Demo data

`npm run seed` creates one support agent and one employee from the `SEED_*` values.

- Existing accounts are skipped. Their password and role are never changed.
- It refuses to run when `NODE_ENV=production`, unless `ALLOW_PRODUCTION_SEED=true` is set.
- With `NODE_ENV=development` it also adds 14 fictional tickets (`CD-5EED01` to `CD-5EED0E`),
  dated within the seven days before the first run. Their ids are fixed, so running it again adds
  nothing and never changes or restores an existing ticket.

Public registration only ever creates employees. Agent accounts come from the seed script.

## Running in production

```bash
npm run build
npm start
```

`npm start` serves the built interface and the API from one address. It stops with a message if
`client/dist` does not exist. Unknown `/api/...` paths return a JSON 404; other paths without a
file ending (such as `/tickets/new`) return the app, so a page refresh works.

`npm start` runs only in production and refuses a different `NODE_ENV`. With the development
`server/.env` from the setup above, override two values in the shell:

```powershell
# PowerShell
$env:NODE_ENV = 'production'
$env:CLIENT_ORIGIN = 'http://localhost:4000'
npm start
```

```bash
# bash
NODE_ENV=production CLIENT_ORIGIN=http://localhost:4000 npm start
```

- `CLIENT_ORIGIN` must be exactly the address people open, for example `https://desk.example.com`.
  A wrong value makes every login and other write fail with `CSRF_REJECTED`.
- The session cookie is `Secure` in production, so a real deployment needs HTTPS. Chrome and
  Firefox also accept it on `http://localhost`; Safari does not.
- Behind a reverse proxy, Express's `trust proxy` setting needs configuring for the rate limit.

This project has not been deployed to a hosting service.

## Using the application

| Page | Path | Notes |
| --- | --- | --- |
| Log in, register | `/login`, `/register` | Registration creates employee accounts |
| Dashboard | `/` | Counts, charts and five newest tickets, scoped by role |
| Analytics | `/analytics` | Agents only |
| Ticket list | `/tickets` | Search, filters, sorting, pages; kept in the URL |
| Create ticket | `/tickets/new` | |
| Ticket details | `/tickets/:id` | Comments and history; agents also manage and delete |
| Profile | `/profile` | Read only |

## API

Base path `/api`. Bodies and responses are JSON.

```json
{ "success": true, "data": {} }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [] } }
```

The session is an HttpOnly cookie set by register and login. Every POST, PATCH and DELETE also
needs an `Origin` header equal to `CLIENT_ORIGIN` and `X-CSRF-Protection: 1`. Unknown body fields
and query parameters are rejected.

### Authentication and health

| Method | Path | Body | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | `name`, `email`, `password` | Create an employee account and log in |
| POST | `/api/auth/login` | `email`, `password` | Log in |
| POST | `/api/auth/logout` | | Clear the session cookie |
| GET | `/api/auth/me` | | Current user |
| GET | `/api/health` | | API and database status (503 if the database is down) |

### Tickets
All need a logged-in user. Employees only reach their own tickets; another person's ticket
answers `404`.

| Method | Path | Who | Body and purpose |
| --- | --- | --- | --- |
| GET | `/api/tickets` | all | List, search, filter, sort, paginate |
| POST | `/api/tickets` | all | `title`, `description`, `type`, `category`, optional `priority` |
| GET | `/api/tickets/:id` | owner or agent | Details, comments and history |
| PATCH | `/api/tickets/:id` | agent | Any of `status`, `priority`, `assignedTo`, `resolution` |
| DELETE | `/api/tickets/:id` | agent | Soft delete |
| POST | `/api/tickets/:id/comments` | owner or agent | `message` |
| GET | `/api/users/agents` | agent | Possible assignees |

| Value | Allowed |
| --- | --- |
| `type` | `incident`, `service_request` |
| `category` | `hardware`, `software`, `network`, `access`, `other` |
| `priority` | `low`, `medium` (default), `high`, `critical` |
| `status` | `open`, `in_progress`, `resolved` (new tickets are `open`) |

List parameters: `page` (1 to 100000), `limit` (1 to 100, default 10), `search` (title and
description, at most 100 characters), `status`, `priority`, `category`, `type`, and `sort`
(`createdAt`, `updatedAt` or `priority`, with `-` for descending; default `-createdAt`).

Resolving needs a non-empty `resolution` in the same request. Reopening clears the resolution
and `resolvedAt`.

### Dashboard

`GET /api/dashboard/stats` takes no parameters. Employees get figures for their own tickets,
agents for all tickets. Deleted tickets are never counted. Lists are shortened here; each holds
every allowed value, zeros included.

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

`daily.days` always has seven entries: today and the six days before it, as **UTC** days.

### Error codes

| Status | Code |
| --- | --- |
| 400 | `VALIDATION_ERROR`, `INVALID_ID`, `BAD_REQUEST` |
| 401 | `UNAUTHENTICATED`, `INVALID_CREDENTIALS` |
| 403 | `FORBIDDEN`, `CSRF_REJECTED` |
| 404 | `NOT_FOUND`, `TICKET_NOT_FOUND` |
| 409 | `EMAIL_IN_USE`, `TICKET_CONFLICT`, `COMMENT_LIMIT` |
| 413 | `BAD_REQUEST` (body over 100 kB) |
| 429 | `RATE_LIMITED` |
| 500, 503 | `INTERNAL_ERROR`, `DATABASE_UNAVAILABLE` |

## Testing

```bash
npm test
npm run lint
npm run build
```

`npm test` needs a running MongoDB and `MONGODB_TEST_URI` in `server/.env`. Each run uses its own
database derived from that name and drops it afterwards.

Last run on 21 December 2026: **419 tests passed** (93 client, 326 server), lint clean and build
successful. Manual checks are described in [docs/TESTING.md](docs/TESTING.md).

## Screenshots

The application running locally with the demo data, signed in as an employee.

**Log in**

![Login page with email and password fields](docs/screenshots/Screenshot%202026-12-21%20120729.png)

**Dashboard: counts, status and priority**

![Employee dashboard with four count cards, a status donut and a priority bar chart](docs/screenshots/Screenshot%202026-12-21%20120511.png)

**Dashboard: seven-day trend and recent tickets**

![Chart of tickets created in the last seven days above the recent tickets table](docs/screenshots/Screenshot%202026-12-21%20120548.png)

**My Tickets: search, filters and sorting**

![Ticket list with a search box, filter menus and ten tickets](docs/screenshots/Screenshot%202026-12-21%20120637.png)

**Ticket details: description, comments and activity**

![Ticket details page with description, comment form, details panel and activity history](docs/screenshots/ticket-details-email-masked.png)

The requester's email address is masked in the last image. Agent screens (ticket management and
analytics) and the phone layout are not shown.

## CodeZero Development Evidence

The project was reviewed and extended in five activities with the Frigga CodeZero VS Code
Extension. [docs/CODE0-USAGE.md](docs/CODE0-USAGE.md) records each one with its findings, changes,
commits, verification and screenshots. The screenshots show part of each conversation: for
Activities 4 and 5 they show only the request.

## Known limitations

**Concurrent editing**
- The API does not accept a ticket version. It detects updates that overlap on the server, but a
  `PATCH` sent from an old copy of a ticket is applied and can overwrite newer values. The
  interface re-reads the ticket before saving and stops if it changed, which leaves a very small
  window.
- If a comment is added while an agent's `PATCH` is being processed, both are stored correctly,
  but the `PATCH` response can be missing that comment. The page then does not show it until the
  ticket is loaded again.

**Security and operations**
- Logout clears the cookie but cannot revoke a copied token, which stays valid until it expires.
- Rate limits are held in memory: per IP address and per 15 minutes, 20 failed logins and,
  separately, 20 registration attempts. Behind a proxy without `trust proxy`, all users would
  share one address.
- Ticket and comment creation are not rate limited.
- Shutdown on `SIGINT` and `SIGTERM` is tested by calling the signal handlers, not by sending real
  operating system signals.
- Losing and regaining the database connection after startup is not logged.
- A test run that is killed can leave its temporary database behind.

**Product**
- A ticket's title, description, type and category cannot be edited, comments cannot be changed,
  and a deleted ticket cannot be restored through the API. A ticket holds at most 500 comments.
- Search scans matching tickets (no text index) and does not match the `CD-XXXXXX` reference.
- Chart days are UTC, not the viewer's time zone: in India, a ticket created before 05:30 counts
  towards the previous date.
- The dashboard does not refresh by itself.
- Demo ticket dates are fixed at first seeding, so a week later the 7-day chart no longer shows them.
- Some stand-alone text links are about 20 px tall, below the 24 px touch target in WCAG 2.2.
- Tested in Chromium-based browsers only, and not with a screen reader.

## License

See [LICENSE](LICENSE).
