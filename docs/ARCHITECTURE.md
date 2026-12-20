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

## Database
- `server.js` connects and builds indexes before it starts listening, and exits if it cannot.
- `users.email` has a unique index, which also stops two simultaneous registrations.
