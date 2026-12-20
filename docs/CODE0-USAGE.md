## Activity 1 — Backend Architecture and MongoDB Integration

### AI Tool
CodeZero VS Code Extension with Claude Code.

### Objective
Review backend architecture, database integration,
configuration validation and authentication.

### Findings and Improvements
- Strengthened CLIENT_ORIGIN validation.
- Improved database startup error reporting.
- Validated test database names before connecting.
- Hardened NODE_ENV, PORT and JWT expiration validation.
- Investigated intermittent database-related test failures.
- Introduced isolated databases for concurrent test runs.
- Enforced production environment configuration.

### Verification
CodeZero reproduced interference between overlapping
test runs using the original shared test database.

After isolation was implemented:
- Three sequential server test runs passed.
- Six overlapping server test runs passed.
- Full project suite reported 108 passing tests.

### Independent Verification
[Record the tests and browser checks I personally completed.]

### Remaining Limitations
- An interrupted test run may leave a test database behind.
- JWTs are not revoked on logout.
- Graceful shutdown is deferred.

### Evidence
[Actual screenshots and Git commit references.]

## Activity 2 — Ticket Authorization Review

### Objective
Review authentication, ownership checks,
role-based permissions and API security.

### AI Assistance
CodeZero reviewed all ticket endpoints and
the centralized visibleTo authorization function.

### Findings
No confirmed authorization vulnerabilities were
identified during the code review.

Three regression testing gaps were identified:
- Employee ownership with search and filters.
- Soft-deleted tickets with search and filters.
- Authorization after an agent's role changes.

### Changes
[Record the regression tests implemented.]

### Independent Verification
[Record actual test results and inspected files.]

### Final Outcome
[Record confirmed results.]

### Evidence
[Actual screenshots and Git commits.]

## Activity 4 — Production Frontend Integration

### AI Tool
CodeZero VS Code Extension with Claude Code.

### Original Problem
In production mode (`npm start`) Express returned a JSON 404 for React
pages such as `/tickets/new`. Opening or refreshing any page except the
API gave an error instead of the application.

### Root Cause
The production server only exposed the API. It had no static serving of
the built React app (`client/dist`) and no React Router fallback that
returns `index.html` for paths that are pages. In development this was
hidden because Vite serves the pages and proxies `/api` to Express.

### Implementation (CodeZero)
- `server/src/middleware/frontend.js` (new): serves `client/dist`.
  Hashed files under `/assets` are cached for a year. Requests for
  paths that look like pages return `index.html` with `no-cache`.
  `requireFrontendBuild` checks that the build exists.
- `server/src/app.js`: `createApp({ clientDist })` mounts the frontend
  only when a build folder is given, after the `/api` routes. An
  explicit `/api` handler keeps unknown API paths a JSON 404, never the
  React page.
- `server/src/server.js`: in production it stops with a clear message
  if the build is missing ("Run npm run build first"), then starts the
  app with the build folder.

### Bug Found by Regression Tests
The first version treated any path with a file extension as a file
request (`path.extname`). Paths whose last segment is a dotfile, such as
`/.gitkeep`, have no extension by that definition, so they were wrongly
answered with the React page instead of a 404. The regression tests
exposed this, and the check was changed to "the last path segment
contains a dot" (`path.basename(req.path).includes('.')`). A redundant
test that overlapped another API 404 test was removed in the same
commit.

### Tests
CodeZero added 30 automated tests. The main new file is
`server/tests/frontend.test.js`, with small fixture files in
`server/tests/site/`. CodeZero reported a final result of
**288 passing tests**.

### Git Commits
- `d458d79` Serve the built app from Express
- `03e2f7b` Add frontend serving tests (also updates README,
  ARCHITECTURE.md, TESTING.md and `server/.env.example`)

A third commit, `9ca288e` "Document production serving", follows these
in the history.

### CodeZero Automated Verification
What CodeZero reported doing itself: reproducing the problem first,
planning, implementing, and running the automated test suite, which it
reported as 288 passing tests. These figures come from CodeZero's
report; this document does not contain the raw test output.

### Independent Verification
[Record the production checks I personally ran: `npm run build`,
`npm start` with `NODE_ENV=production` and `CLIENT_ORIGIN`, refreshing a
deep link such as `/tickets/new`, an unknown `/api` path, login, and
the result of `npm test`. Not yet recorded.]

### Limitations and Production Notes
- `CLIENT_ORIGIN` must be exactly the address people open (for example
  `https://desk.example.com`, no path). The CSRF check compares it with
  the browser's `Origin` header, so a wrong value makes every login and
  write fail with `CSRF_REJECTED`. The `.env` file normally holds the
  development address, so it must be set for a production run.
- In production the session cookie is `Secure`, so a real deployment
  needs HTTPS. Chrome and Firefox accept it on `http://localhost`;
  Safari does not.
- Behind a reverse proxy, Express's `trust proxy` setting is not
  configured, so the rate limit would see the proxy's address. This is
  documented, not implemented.
- `NODE_ENV` must not be `development` for `npm start`.

### Evidence
Commits `d458d79` and `03e2f7b` (both co-authored by Code-Zero), and the
task note `.code0/tasks/6b2837e11e966c2ba1d63967.md`.
No screenshots are included: `docs/screenshots/` currently contains no
image files. [Add screenshots here only if I capture them.]

### Independent Verification

On 21 December 2026, I independently executed:

- npm test — 288 tests passed:
  46 frontend and 242 backend tests.
- npm run lint — completed without errors.
- npm run build — production build succeeded.
- git log --oneline -15 — verified implementation commits.

The production browser verification is recorded
separately when completed.

### Related Commits

- d458d79 — Serve the built app from Express
- 03e2f7b — Add frontend serving tests
- 9ca288e — Document production serving