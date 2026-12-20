# CloudDesk

IT incident and service request management system (MERN monorepo, npm workspaces).
This is a technical assessment: the owner must be able to explain every part of the code.

## Commands (run from the repository root)
- `npm run dev`: API on :4000 and Vite on :5173
- `npm test`: server and client tests
- `npm run lint`
- `npm run build`
- `npm run seed`

## Layout
- `client/`: React, Vite, Tailwind CSS v4 (theme tokens in `client/src/index.css`)
- `server/`: Express 5, Mongoose. `app.js` builds the app; `server.js` starts it
- `docs/`: architecture, testing and CodeZero usage notes

## Conventions
- JavaScript ES modules only.
- API responses: `{ success: true, data }` or `{ success: false, error: { code, message } }`.
- Permission and ownership checks are enforced on the server.
- Never pass a request body straight into a MongoDB query; pick validated fields.
- No extra abstraction layers or unrequested features.

## Client
- Network calls go through `client/src/api/`; never store tokens in web storage.
- `client/src/utils/constants.js` mirrors the server's enums and limits: change both together.
- Tests replace only the Axios adapter (`client/src/test/fakeServer.js`).

## Specification summary
Roles:
- `employee`: public registration only ever creates this role. Sees and comments on own tickets only.
- `agent`: provisioned by the seed script. Manages all non-deleted tickets and analytics.

Ticket model:
- title, description, type (incident | service_request)
- category (hardware | software | network | access | other)
- priority (low | medium | high | critical), status (open | in_progress | resolved)
- createdBy, assignedTo (agents only), resolution, resolvedAt, deletedAt, timestamps
- embedded comments (author, message, createdAt)
- embedded activity (actor, action, previous value, new value, timestamp)

Business rules:
- New tickets are open. Only agents change status, priority or assignment.
- Resolving needs a non-empty resolution; reopening clears resolvedAt.
- Important changes are recorded in activity.
- Delete is soft; deleted tickets are excluded from queries and statistics.
- Statistics come from real data and are scoped by role.

API:
- `/api/auth`: register, login, logout, me (done)
- `/api/health` (done)
- (done) `/api/tickets`: list (pagination, search, sort, filters), create; `/:id` get, patch, soft delete; `/:id/comments`
- `/api/users/agents` (done), `/api/dashboard/stats` (Phase 5)

Phases: 1 setup, 2 auth, 3 ticket backend, 4 React UI (1 to 4 done), 5 dashboard and demo data,
6 testing and security review, 7 documentation and submission.

## Security
- JWT in an HttpOnly cookie; CSRF check needs a matching Origin and the `X-CSRF-Protection: 1` header.
- Tests only run against a database whose name ends in `_test`.

## Workflow
- Work one phase at a time (1 to 7) and wait for approval before the next.
- Do not push, deploy or run destructive commands without approval. Never commit `.env` files.
- Never claim a test passed unless it was run.
- CodeZero activities are performed manually by the owner. Stop before each one.
  Never write CodeZero results, screenshots or verification evidence on their behalf.
  Activities: (1) architecture and MongoDB review, (2) ownership and authorization,
  (3) ticket lifecycle and activity history, (4) a real API/UI issue, (5) missing tests.
