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