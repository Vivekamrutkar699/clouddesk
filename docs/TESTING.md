# Testing

Run `npm test` from the repository root.

- Server: Vitest and Supertest (`server/tests/`)
- Client: Vitest and React Testing Library

Last run on 21 December 2026: 419 passed (93 client, 326 server).

| Area | Test files |
| --- | --- |
| Authentication, rate limits, sessions | `server/tests/auth.test.js`, `client/src/test/auth.test.jsx` |
| Tickets, ownership, lifecycle | `tickets.test.js`, `ticketLifecycle.test.js`, `tickets.test.jsx`, `ticketDetails.test.jsx` |
| Concurrency | `ticketConcurrency.test.js` |
| Dashboard and demo data | `dashboard.test.js`, `demoTickets.test.js`, `dashboard.test.jsx` |
| Production security and serving | `productionSecurity.test.js`, `frontend.test.js`, `productionMode.test.js` |
| Startup, shutdown, configuration | `serverStartup.test.js`, `lifecycle.test.js`, `startup.test.js`, `env.test.js`, `seed.test.js`, `seedScript.test.js`, `testDatabase.test.js`, `health.test.js` |
| URL handling, chart failure, dialog focus | `ticketUrl.test.jsx`, `chartFailure.test.jsx`, `dialogFocus.test.jsx` |

Shutdown tests call the signal handlers directly; no real operating system signal is sent.

Client tests run the real app and replace only the Axios network layer. They do not check
layout or native dialog behaviour, so also use the browser checklist below.

## Manual check: browser
Run `npm run seed` and `npm run dev`, then open http://localhost:5173. Creates real data in
your development database.

Employee
1. Open `/tickets` while signed out: the login page appears.
2. Submit the empty login form: both fields show errors.
3. Register a new account: you land on "My Tickets".
4. Create a ticket. First submit it empty, then fill it in: the ticket page opens.
5. Add a comment. There is no "Manage ticket" panel.
6. Reload the page: you stay signed in. Log out.

Agent
1. Log in with the seeded agent: the menu says "All Tickets" and the new ticket is listed.
2. Try search, each filter, sorting and "Clear filters".
3. Assign the ticket, set it to "In progress" and save: the history records both.
4. Set "Resolved" without text (error), then with a resolution.
5. Reopen it: the resolution disappears and stays in the history.
6. Open the ticket in two tabs, save a change in one, then save in the other: nothing is
   overwritten and a reload button appears.
7. Delete it: Escape cancels; confirming removes it from the list.

Dashboard and analytics
1. `npm run seed` twice: the second run reports 0 demo tickets created.
2. As the seeded employee, note the four cards. They match "My Tickets" with each status filter.
3. There is no Analytics link, and typing `/analytics` is refused.
4. As the seeded agent, the totals are larger. Open Analytics.
5. Delete a ticket and return to the dashboard: the total drops by one.
6. Register a new employee: the dashboard shows zeros and "No tickets yet".

General
- Narrow the window to phone width: the menu button opens the navigation.
- Use only the keyboard (Tab, Enter, Escape) to open a ticket and comment.
- Stop the API and reload: an error with "Try again" appears.
- Delete dialog and phone menu: open one with the keyboard and press Escape. Focus goes back to
  the button that opened it.
- Charts that fail to load: in the browser's developer tools (Network tab), block the request for
  the file whose name starts with `DashboardCharts` (or `Charts`) and reload the dashboard. The cards
  and recent tickets stay, and a "Charts could not be loaded" panel with "Reload page" replaces
  the charts. Unblock it and reload to get the charts back.
- Login limit: 20 wrong passwords from one address within 15 minutes are answered normally; the
  next attempt gives "Too many attempts". Correct logins do not count towards the limit.

## Test database
Server tests need a running MongoDB and `MONGODB_TEST_URI` in `server/.env`, for example
`mongodb://127.0.0.1:27017/clouddesk_test`. Tests **delete data** in it, and refuse to run
unless the database name ends in `_test`. The name is checked before connecting, so a wrong
value creates nothing, and again before anything is deleted. They use their own throwaway JWT
secret and set `NODE_ENV=test` themselves.

Each run uses its own database, named from `MONGODB_TEST_URI` (`clouddesk_<process id>_test`),
and drops it at the end, so overlapping runs do not delete each other's data. The database user
needs permission to create and drop these. A run that is killed can leave its database behind.

## Manual check: production build (PowerShell)
Runs the real production entry point against a scratch local database. It skips `server/.env`,
so nothing from your development or Atlas settings is used. Use a local MongoDB only.

```powershell
npm run build
$env:NODE_ENV = 'production'
$env:PORT = '4000'
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/clouddesk_prodcheck_test'
$env:JWT_SECRET = -join ((1..48) | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) })
$env:CLIENT_ORIGIN = 'http://localhost:4000'
node server/src/start.production.js
```

Leave it running, open http://localhost:4000 in Chrome or Firefox and check:
1. The login page appears. Register an account: you land on the dashboard.
2. Open `/tickets/new`, then press F5: the page reloads instead of showing an error.
3. Open `/api/nope`: JSON with `NOT_FOUND`. Open `/assets/missing.js`: a 404.
4. In the browser's developer tools, the `clouddesk_token` cookie is `HttpOnly` and `Secure`.
5. With `CLIENT_ORIGIN` set to another address, registering fails with `CSRF_REJECTED`.

Stop it with Ctrl+C. In a new terminal, delete the scratch database, and close the old one so
its settings are gone (the variables above only exist in that window):

```powershell
mongosh clouddesk_prodcheck_test --eval "db.dropDatabase()"
```

Rename `client/dist` and start again: it exits with `Run "npm run build" first`. Rename it back.

## Manual check: tickets (PowerShell, with `npm run dev` running)
Needs the accounts from `npm run seed`. This creates a ticket in your development database
and soft-deletes it at the end.

```powershell
$base = 'http://localhost:5173/api'
$headers = @{ Origin = 'http://localhost:5173'; 'X-CSRF-Protection' = '1' }
function Connect-Desk {
  $email = Read-Host 'Email'; $password = Read-Host 'Password'
  $json = @{ email = $email; password = $password } | ConvertTo-Json
  Invoke-RestMethod "$base/auth/login" -Method Post -Headers $headers -ContentType 'application/json' -Body $json -SessionVariable s | Out-Null
  $s
}
function Send-Desk($session, $method, $path, $data) {
  $p = @{ Uri = "$base$path"; Method = $method; Headers = $headers; WebSession = $session }
  if ($data) { $p.Body = $data | ConvertTo-Json; $p.ContentType = 'application/json' }
  try { (Invoke-RestMethod @p).data } catch { Write-Host $_.ErrorDetails.Message }
}

$emp = Connect-Desk   # the seeded employee
$agt = Connect-Desk   # the seeded agent

$t = (Send-Desk $emp Post '/tickets' @{ title='VPN keeps dropping'; description='Every ten minutes.'; type='incident'; category='network' }).ticket
Send-Desk $emp Patch "/tickets/$($t.id)" @{ status='resolved' }          # FORBIDDEN
$agentId = (Send-Desk $agt Get '/users/agents').agents[0].id
(Send-Desk $agt Patch "/tickets/$($t.id)" @{ status='in_progress'; assignedTo=$agentId }).ticket.status
(Send-Desk $emp Post "/tickets/$($t.id)/comments" @{ message='Happened again.' }).ticket.comments.author.name
Send-Desk $agt Patch "/tickets/$($t.id)" @{ status='resolved' }          # VALIDATION_ERROR
(Send-Desk $agt Patch "/tickets/$($t.id)" @{ status='resolved'; resolution='Updated the client.' }).ticket.resolvedAt
$r = (Send-Desk $agt Patch "/tickets/$($t.id)" @{ status='open' }).ticket
$r | Format-List status, resolvedAt, resolution                          # open, both empty
$r.activity | Format-Table action, previousValue, newValue
Send-Desk $agt Get '/tickets/abc'                                        # INVALID_ID
Send-Desk $agt Delete "/tickets/$($t.id)"
Send-Desk $emp Get "/tickets/$($t.id)"                                   # TICKET_NOT_FOUND
```

## Manual check: authentication (Windows PowerShell, with `npm run dev` running)
This creates a real account in your development database.

```powershell
$base = 'http://localhost:5173/api'
$headers = @{ Origin = 'http://localhost:5173'; 'X-CSRF-Protection' = '1' }
$body = @{ name = 'Manual Tester'; email = 'manual@example.com'; password = 'Manual-pass-123' } | ConvertTo-Json

Invoke-RestMethod "$base/health"

# Register (the role should be "employee")
(Invoke-RestMethod "$base/auth/register" -Method Post -Headers $headers -ContentType 'application/json' -Body $body -SessionVariable session).data.user

# The cookie in $session identifies you
(Invoke-RestMethod "$base/auth/me" -WebSession $session).data.user

# Duplicate email: expect EMAIL_IN_USE
try { Invoke-RestMethod "$base/auth/register" -Method Post -Headers $headers -ContentType 'application/json' -Body $body } catch { $_.ErrorDetails.Message }

# Asking for the agent role: expect VALIDATION_ERROR
$bad = @{ name = 'Sneaky'; email = 'sneaky@example.com'; password = 'Manual-pass-123'; role = 'agent' } | ConvertTo-Json
try { Invoke-RestMethod "$base/auth/register" -Method Post -Headers $headers -ContentType 'application/json' -Body $bad } catch { $_.ErrorDetails.Message }

# Missing CSRF headers: expect CSRF_REJECTED
try { Invoke-RestMethod "$base/auth/login" -Method Post -ContentType 'application/json' -Body $body } catch { $_.ErrorDetails.Message }

# Log out, then expect UNAUTHENTICATED
Invoke-RestMethod "$base/auth/logout" -Method Post -Headers $headers -WebSession $session
try { Invoke-RestMethod "$base/auth/me" -WebSession $session } catch { $_.ErrorDetails.Message }
```
