# Testing

Run `npm test` from the repository root.

- Server: Vitest and Supertest (`server/tests/`)
- Client: Vitest and React Testing Library

## Test database
Server tests need a running MongoDB and `MONGODB_TEST_URI` in `server/.env`, for example
`mongodb://127.0.0.1:27017/clouddesk_test`. Tests **delete data** in it, and refuse to run
unless the database name ends in `_test`. They use their own throwaway JWT secret.

## Manual check (Windows PowerShell, with `npm run dev` running)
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
