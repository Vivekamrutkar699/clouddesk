# CodeZero Usage

Five activities performed with the Frigga CodeZero VS Code Extension (with Claude Code) on
20 and 21 December 2026.

| # | Activity | Kind | Main commits |
| --- | --- | --- | --- |
| 1 | Backend architecture and MongoDB integration | Review, then fixes | `8d93730`, `71e17bf`, `2b5ebf6`, `fc7ebd2` |
| 2 | Ticket authorization | Review, then tests | `d2674da` |
| 3 | Ticket lifecycle and feature mapping | Read-only review | none (reviewed `c63d4a7`) |
| 4 | Production frontend integration | Fix and tests | `d458d79`, `03e2f7b`, `9ca288e` |
| 5 | Final regression tests | Tests and one fix | `3e23cba`, `57c2cf5`, `c7f3220` |

**Reading the results.** Test counts under each activity are the figures at that time. "Reported"
means CodeZero or the project owner reported them; raw test output is not stored here.
"Independent verification" lists only checks the project owner ran personally.

**Reading the screenshots.** They were captured by the project owner on 21 December 2026 from the
CodeZero panel in VS Code. All five activities were run in the same chat, so the title "CloudDesk
architecture and MongoDB integration review" appears on every one. Each shows only the part of the
conversation that was on screen; see [what the screenshots cover](#screenshots-and-evidence).

---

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

### Verification (reported by CodeZero)
CodeZero reproduced interference between overlapping
test runs using the original shared test database.

After isolation was implemented:
- Three sequential server test runs passed.
- Six overlapping server test runs passed.
- Full project suite reported 108 passing tests.

### Independent Verification
No independent verification is recorded for this activity.

### Screenshots

**1.1 Initial review result**

![CodeZero chat showing the architecture review result and the registration flow from route to MongoDB](screenshots/Screenshot%202026-12-21%20122415.png)

Shows CodeZero's review: no critical or high issues, one medium and six low, followed by the registration path traced from middleware to the `users` collection. CodeZero states that it changed no files and did not run the test suite in this step.

**1.2 Database startup errors**

![CodeZero writing db.js with a DatabaseStartupError class and startup hints](screenshots/Screenshot%202026-12-21%20122454.png)

Shows CodeZero writing `db.js` with separate messages for a failed connection and failed index creation, adding only the error type and code. This is the improved startup error reporting listed above.

**1.3 A database for each test run**

![CodeZero writing the Vitest setup that gives each test run its own database](screenshots/Screenshot%202026-12-21%20122526.png)

Shows the code that names the test database after the process id and drops only that database afterwards.

**1.4 Cause and fix of the intermittent failure**

![CodeZero explaining that two overlapping test runs shared one database](screenshots/Screenshot%202026-12-21%20122535.png)

Shows CodeZero's explanation: overlapping runs deleted each other's users. It records the reproduction (3 of 3 attempts), states the limit of its evidence, and describes the fix and the production start check.

### Limitations noted at the time
- An interrupted test run may leave a test database behind.
- JWTs are not revoked on logout.
- Graceful shutdown was deferred. It was added later, during the final hardening phase
  (commit `15f57d3`), which was not one of these five activities.

### Evidence
- `8d93730` Stricter environment validation and script environments (co-authored by Code-Zero)
- `71e17bf` Check test database name before connecting (co-authored by Code-Zero)
- `2b5ebf6` Update documentation (co-authored by Code-Zero)
- `fc7ebd2` fix: isolate concurrent test runs and enforce production configuration
- Task note `.code0/tasks/6b27978e18b0984e77143526.md`

---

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

It also noted, as optional, that ticket and comment creation have no rate limit. This was not
implemented.

### Changes
Test-only; no production code changed.
- `server/tests/tickets.test.js`: an employee searching with a filter gets only their own
  matching ticket, and the pagination total counts only theirs.
- `server/tests/ticketLifecycle.test.js`: a soft-deleted ticket disappears from filtered searches
  and totals, for both the owner and an agent.
- `server/tests/ticketLifecycle.test.js`: after an agent is demoted, the same cookie gets `403` on
  update, delete and the agent list, and the ticket is unchanged.

### Results (reported by CodeZero)
`npm test`: 199 passed (196 server, 3 client). Lint, build and `git diff --check` succeeded.
CodeZero stated that it did not temporarily break the checks to confirm the new tests fail.

### Independent Verification
No independent verification is recorded for this activity.

### Final Outcome
No authorization defect was found. The three gaps are covered by regression tests.

### Screenshots

**2.1 Review result and `visibleTo`**

![CodeZero reporting no authorization vulnerability and showing the visibleTo function](screenshots/Screenshot%202026-12-21%20122625.png)

Shows the conclusion that no authorization or API security vulnerability was found in the ticket endpoints, reviewed at `c63d4a7` without running tests or changing files, and why `visibleTo` limits employees to their own tickets.

**2.2 Endpoint traces and test gaps**

![CodeZero table of ticket endpoints followed by three test coverage gaps](screenshots/Screenshot%202026-12-21%20122643.png)

Shows the role and database operation for each endpoint and the three missing tests listed above. It does not show the tests being written; those are in commit `d2674da`.

### Evidence
- `d2674da` test: add CodeZero authorization and lifecycle regression coverage. This commit also
  contains the React frontend built in Phase 4.

---

## Activity 3 — Ticket Lifecycle and Feature Mapping Review

### Objective
Trace creation, assignment, priority and status changes, resolution, reopening, comments and soft
deletion from the Express routes to MongoDB. For each: endpoint, middleware and validation,
controller and service, database operations, activity history and test coverage. Read-only: no
files changed. The code reviewed was `c63d4a7`.

### Feature Map

| Workflow and endpoint | Service method | Database | History recorded |
| --- | --- | --- | --- |
| Create: `POST /api/tickets` | `createTicket` | `Ticket.create` | `created` |
| Assign: `PATCH /:id` (agent) | `updateTicket` | `findOne`, `User.findOne`, `save` | `assignment_changed` |
| Priority: `PATCH /:id` (agent) | `updateTicket` | `findOne`, `save` | `priority_changed` |
| Status: `PATCH /:id` (agent) | `updateTicket` | `findOne`, `save` | `status_changed` |
| Resolve: `PATCH /:id` (agent) | `updateTicket` | `findOne`, `save` | `status_changed`, `resolution_changed` |
| Reopen: `PATCH /:id` (agent) | `updateTicket` | `findOne`, `save` | `status_changed`, `resolution_changed` |
| Comment: `POST /:id/comments` | `addComment` | atomic `updateOne` with `$push` | none (comments keep their own author and time) |
| Delete: `DELETE /:id` (agent) | `softDeleteTicket` | `findOne`, `save` | `deleted` |

### What held up
Resolution and `resolvedAt` stayed consistent; activity entries are saved in the same write as
the change; deleted tickets are unreachable; only existing agents can be assigned; truly
simultaneous updates get `409`, and comments do not cause false conflicts.

### Confirmed Defect (medium): stale data can overwrite newer changes
The version check compares only with the copy loaded during the same request. A client cannot say
which copy it was editing, so an agent saving from an old screen gets `200` and silently replaces
another agent's newer value. CodeZero suggested returning a `version` with each ticket and
requiring it in `PATCH`.

### Missing tests and optional improvements it listed
Missing tests included reopening with a resolution, resolving twice, a mixed valid and invalid
update, delete during an update, several comments at the 500 limit, and commenting on a deleted
ticket. Optional improvements were storing assignee ids in the history and limiting history growth.

### Outcome
- No files were changed in this activity.
- The suggested server-side version check was **not implemented**. In Phase 4 the interface was
  given a re-read before saving (`client/src/components/tickets/AgentControls.jsx`), which makes
  the problem much less likely but does not remove it. See the README's known limitations.
- Delete during an update and comments at the limit were tested later, in Activity 5.

### Independent Verification
No independent verification is recorded for this activity.

### Evidence
The full review output is not stored in the repository; the screenshots below show part of it.
No commit, because nothing changed.

### Screenshots

**3.1 The request**

![The prompt asking CodeZero to perform Activity 3](screenshots/Screenshot%202026-12-21%20122701.png)

Shows the prompt given to CodeZero: the workflows to trace and the risks to investigate.

**3.2 Feature map**

![CodeZero table mapping each ticket workflow to its service, database operation and history entry](screenshots/Screenshot%202026-12-21%20122714.png)

Shows CodeZero's map from endpoint to database and history, and the start of "What holds up". The stale-data defect described above is below the visible area and is not shown.

---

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

### Tests (reported by CodeZero)
CodeZero added 30 automated tests, mainly `server/tests/frontend.test.js` with small fixture
files in `server/tests/site/`, and reported **288 passing tests**. It reproduced the problem
first, planned, implemented and ran the suite.

### Independent Verification
On 21 December 2026, I independently executed:

- `npm test`: 288 tests passed (46 frontend and 242 backend).
- `npm run lint`: completed without errors.
- `npm run build`: production build succeeded.
- `git log --oneline -15`: verified the implementation commits.

No manual production browser check by me is recorded.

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
- `d458d79` Serve the built app from Express (co-authored by Code-Zero)
- `03e2f7b` Add frontend serving tests; also updates documentation (co-authored by Code-Zero)
- `9ca288e` Document production serving (co-authored by Code-Zero)
- Task note `.code0/tasks/6b2837e11e966c2ba1d63967.md`

### Screenshots

**4.1 The request**

![The prompt asking CodeZero to perform Activity 4](screenshots/Screenshot%202026-12-21%20122729.png)

Shows the prompt: the reported problem (`npm start` not serving the built React app), what to review and the requirements for a fix. It does not show CodeZero's investigation, changes or test results; for those see the commits and task note above.

---

## Activity 5 — Final Regression Tests

### Objective
Add the remaining regression tests for concurrent ticket updates, production security, frontend
URL validation, and startup and shutdown. CodeZero first reviewed `15f57d3` without changing it,
presented a plan, and waited for approval. Production code was to change only if a test showed a
real defect.

### Concurrency tests (8)
`server/tests/ticketConcurrency.test.js` with `server/tests/helpers/race.js`. A real request is
held just after it loads the ticket, a second request completes, then the first is released. No
timers, so the order is the same on every run.
- Two agents changing different fields, or the same field: the stale save gets `409` and the
  database holds only the first change, with matching history.
- Two resolutions: one resolution and one `resolvedAt`; the refused agent can retry.
- Update against delete, in both orders.
- A comment during an update: both are stored, with no conflict.
- Several simultaneous comments are all stored; three at 499 comments give one success and two
  `COMMENT_LIMIT`.

### Production security tests (24)
`server/tests/productionSecurity.test.js`:
- The production cookie is `HttpOnly`, `Secure`, `SameSite=Lax` with an expiry, and is cleared
  with the same attributes.
- Security headers on success, error, rate-limited, page and missing-file responses; no
  `X-Powered-By`; scripts only from the same origin.
- `Cache-Control: no-store` across authenticated reads, writes, login and errors.
- CSRF edge cases (look-alike host, other port or scheme, `null` origin and others) and no CORS
  headers.
- Login rate limit for unknown emails, and refusal of a correct password once limited.

### Frontend URL validation tests (42) and server query tests (24)
- `client/src/test/ticketUrl.test.jsx`: odd page numbers, unknown or repeated filters, hostile
  search text, and a page past the end.
- `server/tests/tickets.test.js`: the API rejects malformed page, limit, filter and sort values,
  and answers a page past the end with an empty list and the true total.

### Fix: page-number validation
`client/src/pages/TicketListPage.jsx` read the page with `Number()`, so addresses such as
`?page=1e2` or `?page=0x10` became pages 100 and 16, although the server accepts digits only.
The page is now accepted only when it is plain digits; anything else falls back to page 1
(commit `57c2cf5`).

### Startup and shutdown tests (14)
- `server/tests/serverStartup.test.js` (7): runs `server.js` with exit and signal handlers
  replaced: missing production build, database failures, which build is passed to the app,
  `SIGINT` and `SIGTERM` handling, and a port already in use.
- `server/tests/seedScript.test.js` (7): runs the seed script as a separate process in the test
  database, on success and on bad input.

No real operating system signal is sent; the registered handlers are called directly.

### Results
112 tests added (42 client, 70 server), from 307 to **419**: 93 client and 326 server.
The owner reported all passing, with lint and the production build succeeding. The same counts
were obtained again on 21 December 2026 during final documentation, run by Claude Code, both in
the project folder and in a fresh clone.

### A limitation these tests do not cover
The comment-during-update test checks what is stored. The `PATCH` response in that situation can
omit the new comment, because it is built from the copy loaded before the comment was added.
This was confirmed during final documentation with a temporary probe (response: `200` with no
comments; stored and next read: one comment). Stored data is correct. It has not been changed.

### Independent Verification
No separate independent verification is recorded for this activity beyond the test totals above.

### Evidence
- `3e23cba` Production security tests. This commit holds the concurrency, security and client URL
  test files.
- `57c2cf5` URL validation tests: server query tests and the page-number fix.
- `c7f3220` Application startup and shutdown tests.
- All three are co-authored by Code-Zero. Task note `.code0/tasks/6b2848f418b0984e7714adaf.md`.

### Screenshots

**5.1 The request**

![The prompt asking CodeZero to perform Activity 5](screenshots/Screenshot%202026-12-21%20122805.png)

Shows the prompt: the baseline of 307 tests and the requested concurrency and production security coverage. It does not show CodeZero's plan, the new tests or the final counts; for those see the commits, test files and task note above.

---

## Screenshots and evidence

**CodeZero screenshots.** Ten screenshots are shown under the activities above.

| Activity | Screenshots | Shown | Not shown |
| --- | --- | --- | --- |
| 1 | 1.1 to 1.4 | Review result, code written, cause and fix of the test failure | Final test totals |
| 2 | 2.1, 2.2 | Review result and test gaps | The tests being written and run |
| 3 | 3.1, 3.2 | Request and feature map | The stale-data defect and suggested fix |
| 4 | 4.1 | Request only | Investigation, fix and results |
| 5 | 5.1 | Request only | Plan, tests and results |

No screenshot of a full test run or of Git history is included. The commits and `.code0/tasks/`
notes under each activity are the other evidence; Activity 3 changed no files, so it has neither.

**Application screenshots.** Captured by the project owner on 21 December 2026, signed in as an
employee. They show the application running; they are not CodeZero output and do not verify the
findings of any particular activity. The one that shows the address bar is on the development
server (`localhost:5173`), so it is not evidence of the production setup in Activity 4.

| Screenshot | Shows |
| --- | --- |
| [Login](screenshots/Screenshot%202026-12-21%20120729.png) | Login page |
| [Dashboard, counts and charts](screenshots/Screenshot%202026-12-21%20120511.png) | 10 tickets: 6 open, 2 in progress, 2 resolved |
| [Dashboard, trend and recent](screenshots/Screenshot%202026-12-21%20120548.png) | Seven-day chart and recent tickets |
| [My Tickets](screenshots/Screenshot%202026-12-21%20120637.png) | Search, filters and the employee's 10 tickets |
| [Ticket details](screenshots/ticket-details-email-masked.png) | Description, comment form and activity (email masked) |
