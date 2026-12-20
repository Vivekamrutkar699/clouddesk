# CloudDesk

IT Incident & Service Request Management System.

> Work in progress: project setup and authentication are in place. Tickets are not built yet.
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

## Authentication API

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Create an employee account and log in |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/logout` | Clear the session cookie |
| GET | `/api/auth/me` | Current user |
| GET | `/api/health` | API and database status (503 if the database is down) |

POST requests need a matching `Origin` header and `X-CSRF-Protection: 1`.

## Known limitations
- Logout clears the cookie but cannot revoke a copied token, which stays valid until it expires.
- The rate limit (20 register or login attempts per 15 minutes per IP) is held in memory.
  Behind a reverse proxy, Express's `trust proxy` setting would need configuring.

## Deferred improvements
- Graceful shutdown: on `SIGINT` or `SIGTERM`, close the HTTP server and disconnect from MongoDB.
- Log MongoDB `disconnected` and `reconnected` events after startup.

## Other commands
```bash
npm test
npm run lint
npm run build
```
