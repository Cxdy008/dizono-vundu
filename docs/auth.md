# Authentication

Overview of how access to content management works.

## Scope

- Reading content (published posts, projects, categories, tags) is public.
- Creating, editing and deleting content requires an authenticated session.
- There is no public sign-up. Accounts are provisioned out-of-band through a server-side script.

## Flow

```
POST /auth/login   -> validates credentials, starts a session
POST /auth/logout  -> ends the session
GET  /auth/me      -> returns the current session, if any
```

- Passwords are stored only as hashes (`Bun.password`).
- The session is a signed token delivered in an `httpOnly`, `secure` cookie. It is never exposed to client-side JavaScript.
- Configuration such as signing secrets lives in environment variables and is never committed.

## Route protection

- Write routes (`POST`, `PATCH`, `DELETE`) use a shared Elysia guard/macro.
- Read routes stay public, but unpublished content is only returned to an authenticated session.
- The login endpoint is rate-limited.
