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

## Workflow
- Work one phase at a time (1 to 7) and wait for approval before the next.
- Do not push, deploy or run destructive commands without approval. Never commit `.env` files.
- Never claim a test passed unless it was run.
- CodeZero activities are performed manually by the owner. Stop before each one.
  Never write CodeZero results, screenshots or verification evidence on their behalf.
  Activities: (1) architecture and MongoDB review, (2) ownership and authorization,
  (3) ticket lifecycle and activity history, (4) a real API/UI issue, (5) missing tests.
