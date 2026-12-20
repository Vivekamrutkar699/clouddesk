# Architecture

```
Browser ──> Vite dev server :5173 ──/api proxy──> Express :4000 ──> MongoDB
```

## Request flow

```
helmet → JSON parser → cookie parser → CSRF check → route
  → rate limit → Zod validation → controller → service → Mongoose
  → errors go to one central error handler
```

## Authentication
1. Register or login: the password is hashed or compared with bcrypt (12 rounds).
2. The server signs a JWT holding only the user id and sends it as an HttpOnly, SameSite=Lax cookie.
3. `requireAuth` verifies the token and loads the user from MongoDB on every request.
4. `requireRole` then checks the role taken from the database, not from the token.

Limitation: tokens are stateless. Logout only clears the browser's cookie, so a copied token
keeps working until it expires (`JWT_EXPIRES_IN`). Revoking it would need server-side state,
such as a token version on the user checked by `requireAuth`.

## Database
- `server.js` connects and builds indexes before it starts listening, and exits if it cannot.
  The message says which of the two failed, and never includes the connection string.
- `users.email` has a unique index, which also stops two simultaneous registrations.
- Deferred: graceful shutdown, and logging of connection loss and recovery.

## Configuration
`config/env.js` validates the environment at startup and stops with the names of the invalid
variables, without printing their values.
