# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Personal website / blog monorepo with two independent packages, each with its own `bun.lock` and `node_modules`:

- `backend/` — REST API: Bun + Elysia + Drizzle ORM (PostgreSQL) + Zod.
- `frontend/` — React 19 + Vite + TypeScript + React Router. The public site (home, projects, writing, and their detail pages) and the admin (`/admin`) are implemented. Design brief in `DESIGN.md`, design system and screen boards in `frontend/design/`.

The data model (users, categories, tags, posts, projects, post_tags, post_translations, project_translations) is documented as a Mermaid ER diagram in `docs/erm.md`; the auth design is in `docs/auth.md`. The repository is public: keep docs high-level and never commit secrets or account details. The frontend Dockerfile is still an empty placeholder.

## Commands

Run the database first (Postgres 18, exposed on host port **5435**, credentials `admin`/`admin`, db `blog`):

```sh
docker compose up -d db
```

Backend (run from `backend/`; requires `backend/.env` — see `.env.example` — validated by Zod in `src/env.ts`; `JWT_SECRET` must be ≥ 32 chars):

```sh
bun install
bun run dev                     # watch mode, serves on :3000 (OpenAPI at /api/openapi, disabled in production)
bun run db:generate             # generate a migration from schema changes into src/db/migrations
bun run db:migrate              # apply migrations (runtime migrator, same one the Docker image runs on start)
bun run user:set <email> <name> # create/update the admin account; prompts for the password
bun test                        # all tests (no database needed)
bun test tests/http.test.ts     # one file; add -t "<name>" to filter by test name
bun run typecheck               # two passes: Bun code (tsconfig.json) and the Worker (tsconfig.worker.json)
bun run worker:dev              # run the Cloudflare Worker locally (workerd) on :8787
bun run worker:types            # regenerate worker-configuration.d.ts after changing wrangler.jsonc
bun run deploy:check            # build the frontend, then upload a version without deploying (startup validation)
bun run deploy                  # build the frontend, then deploy the Worker (site + API) to production
```

`wrangler dev` reads secrets from `.dev.vars` or `.env`, and the database from `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE=postgresql://...` (local dev bypasses Hyperdrive).

Production Worker (`wrangler.jsonc`): one Worker serves the whole site on the custom domain `cxdy.me`. The built frontend (`frontend/dist`) is uploaded as static assets with SPA fallback (`not_found_handling: single-page-application`), and `run_worker_first: ["/api/*"]` sends only API paths to the script, so page and file requests never invoke the Worker (no CPU, not billed as requests). `www.cxdy.me` redirects to the apex through a zone Redirect Rule, outside this file. Unknown paths return `index.html` with 200 and React shows the 404. `frontend/public/_headers` caches `/assets/*` (hashed) for a year; `robots.txt` keeps `/admin` and `/api` out of search engines. Always deploy with `bun run deploy`, which rebuilds the frontend, so a stale `dist` is never shipped; the contact email must be in `frontend/.env.local` at build time. Hyperdrive config `blog-db` points at Neon production over the direct (unpooled) URL with query caching disabled, so a read right after a write is never stale. `placement.region` is `aws:us-east-1`, next to the database; check the `cf-placement` response header. Secrets (`JWT_SECRET`, `AWS_*` storage credentials) live only in Cloudflare and persist across `wrangler deploy`. The Workers Free plan allows 10 ms of CPU per request, and production medians exceed it for DB-backed routes (posts ≈ 16 ms, login ≈ 31 ms) without being cut off so far. Measure per-request CPU with `wrangler tail --format json` (`cpuTime`). The CPU is spread across the `pg` driver and V8, with no single hotspot.

`docker compose up api` builds and runs the API container against the `db` service.

Neon (production database and object storage, project linked in `backend/.neon`, services declared in `backend/neon.ts`):
- Neon's vars live in `backend/.env.neon` (gitignored), **not** `.env`, which stays pointed at the local Docker database. Never let a `neon` command write to `.env`: pass `--no-env-pull` to `neon deploy` / `neon checkout`, and `neon env pull --file .env.neon`.
- Migrations: `bun --env-file .env.neon src/db/migrate.ts`. `migrate.ts` and `drizzle.config.ts` prefer `DATABASE_URL_UNPOOLED`, because Neon's pooled URL (PgBouncer, transaction mode) breaks schema work.
- For throwaway testing, use a Neon branch (`neon checkout <name> --create --no-env-pull`, then `neon env pull --file .env.neon.<name>`) rather than production, then `neon branches delete <name>` and `neon checkout production --no-env-pull`.

Frontend (run from `frontend/`):

```sh
bun install
bun run dev
bun run build        # tsc -b && vite build
bun run lint
```

The frontend has no tests yet. `bun run dev` proxies `/api` to the backend on :3000, so run both. The contact email comes from `VITE_CONTACT_EMAIL` in a gitignored `frontend/.env.local` (see `.env.example`): it ends up in the public site, never in the repo; without it the Email links are hidden.

## Frontend architecture

- Routes: English at `/…`, Portuguese at `/pt/…` (`app/App.tsx`). The language comes from the URL through `LanguageContext`; all interface copy lives in `i18n/strings.ts`, written per language. Fixed content (name, links, technology strip, the status line text) is in `content/site.ts` and `i18n/strings.ts`.
- Styling uses only the classes in `src/styles/components.css` and the tokens in `tokens.css`, the same files the design boards in `frontend/design/` load. Change a piece in the guide and in `components.css` together; never add loose colours or sizes in components.
- Each home section loads on its own through `api/useResource.ts`: skeleton, inline error with "Try again", and nothing rendered when the list is empty. API calls time out after 10 s.
- The public site never asks for drafts (`GET /api/posts` without `drafts=true`), even with a session. A draft opened by its URL with a session shows as a preview with a banner, and has no previous / next.
- `useResource(load, deps)` reloads when `deps` change and keeps the old data with `refreshing` (the Writing list dims instead of going back to a skeleton); a 404 comes back as `notFound`. The Writing filter and page live in the URL (`?category=&tag=&page=`).
- Markdown (post bodies, project write-ups) goes through `content/markdown.ts` only: markdown-it with raw HTML escaped, plus highlight.js. `components/Prose.tsx` is kept out of `Inner.tsx` so the renderer stays in the lazily loaded detail-page chunk; keep it that way.
- `palette/`: the ⌘K / Ctrl+K command palette. `search.ts` is pure (accent- and case-insensitive matching with highlight segments); projects and posts are fetched on first open.
- `admin/`: the admin at `/admin/*` (login, posts, post editor, projects, project editor, categories and tags), mounted by `App.tsx` as one lazily loaded chunk (`AdminRoot` with `useRoutes`) so the public bundle never carries it. Interface copy is Portuguese only and lives in the admin components, not in `i18n/strings.ts`. `admin/api.ts` is its client: any 401 sends the user to `/admin/login?next=…&expired=1`. Editors split a loader (skeleton, not found, couldn't load) from a form mounted with the data (`key` by id). `UnsavedGuard` blocks leaving with changes; the editor's own navigations after saving or deleting pass `state: { skipGuard: true }`.
- `admin/MarkdownEditor.tsx`: CodeMirror 6 with an Obsidian-style live preview (a `ViewPlugin` building decorations from the Markdown syntax tree): marks are hidden except on the lines holding the cursor while the editor has focus; fenced code gets the block look and its ``` lines collapse; image lines render the image. Classes are the guide's `.md-*` (section 31). Images pasted, dropped or inserted upload to `/api/uploads` behind a placeholder.
- `TechStrip` and `GraphBand` are the two motion exceptions in `DESIGN.md`: both read the `--marquee-speed` / `--duration-draw` tokens and stay still under reduced motion.

## Backend architecture

Strict layering per entity, each layer exported as a plain object literal (no classes):

`controllers/` → `services/` → `repositories/` → `db/`

- **Two runtimes, one app** — every route is under `/api` (set once in `createApp`), so the same origin can serve the frontend. `app.ts` exports `createApp(config)`, which composes the app (error handler, CORS, OpenAPI, controllers) without listening. `index.ts` is the Bun entry (dev server, Docker); `worker.ts` is the Cloudflare Workers entry (`CloudflareAdapter`, `.compile()`, deployed with `wrangler.jsonc`). Tests call `createApp().handle(new Request(...))`. Shared code must run in both: no `Bun.*` APIs outside `src/scripts`, `src/db/migrate.ts` and `src/index.ts` (use `process.env`, Web Crypto, `node:*` modules covered by `nodejs_compat`). The Worker typecheck excludes those Bun-only files.
- **db/client.ts** — `db` is a single Drizzle instance built once per isolate over a Proxy "pool". In the Worker the Proxy resolves to a per-request `pg` Pool over Hyperdrive, bound with `withRequestDb` via `AsyncLocalStorage` (Workers cannot reuse connections across requests); in Bun it falls back to one process-wide pool from `DATABASE_URL`. The Proxy reports `Pool.prototype` because Drizzle checks `instanceof Pool` before transactions. Do not build Drizzle per request: its constructor re-runs `extractTablesRelationalConfig` over the whole schema, which profiling showed as the top CPU cost of every request. The Proxy must answer inspection without a pool (`drizzle()` reads `constructor` at module load, when a Worker has neither a request nor `DATABASE_URL`). Drizzle queries are lazy, so they must be awaited inside `withRequestDb`. A local `.env` with `DATABASE_URL` hides global-scope failures in `wrangler dev`: `tests/dbClient.test.ts` covers this, and `wrangler versions upload` runs Cloudflare's startup validation without deploying. Repositories just import `db`. Never cache request-derived objects (connections, promises) at module scope.
- **controllers/** — Elysia instances defining routes, `.use()`d in `app.ts`. Validation uses Zod schemas directly in route options (`params`, `query`, `body`). Handlers have no `try/catch`: they just return the service result.
- **services/** — business rules: existence checks, slug uniqueness, reference validation, draft visibility. They return single rows (not `.returning()` arrays) and signal failure by throwing errors from `src/errors.ts`. The global `plugins/errorHandler.ts` maps them to 404/409/401/429/502/503, maps Postgres `23505`/`23503` to 409 (also when wrapped in Drizzle's `DrizzleQueryError.cause`), leaves Elysia's own validation (422) and routing errors alone, and turns the rest into a generic 500.
- **repositories/** — only layer that touches `db`. Uses the Drizzle relational query API (`db.query.x.findFirst/findMany` with `with:`) for reads, and the query builder for writes with `.returning()` (so writes return arrays — callers destructure `[row]`). Multi-table writes (e.g. post + tags) use `db.transaction`.
- **models/** — Zod input schemas (`xSchema` for create, `updateXSchema` = partial) and inferred types.
- **db/schema/** — one file per table plus its `relations()`. New tables must be added to both the `schema` object and the re-exports in `db/schema/index.ts`; the relational query API depends on the `schema` object passed to `drizzle()` in `db/client.ts`.

Auth (`plugins/auth.ts`): a JWT in an `httpOnly` `session` cookie. Every controller `.use(auth)` and opts in per route with the macros `auth: true` (401 unless logged in; `userId: string` in context) or `optionalAuth: true` (`userId: string | null`). Writes use `auth`; public reads of posts use `optionalAuth` and pass `includeDrafts` to the service, so drafts only reach a session (the list additionally requires `?drafts=true`). There is no sign-up route; `user:set` is the only way to create accounts. Passwords use PBKDF2 via Web Crypto (`lib/password.ts`) with a low iteration count to fit the Workers Free 10 ms CPU budget; this relies on `MIN_PASSWORD_LENGTH` (randomly generated passwords), so do not lower that. Failed logins are rate limited per client in the `login_attempts` table (fixed window computed with Postgres `now()`, so it holds across isolates and processes); a successful login clears that client's row and purges expired ones. The session cookie is scoped to `Path=/api`. The client key comes from the `CLIENT_IP_HEADER` env var (`cf-connecting-ip` on Workers).

Uploads (`/api/uploads`): `POST` (session required, multipart `file`) stores an image in Neon Object Storage under a generated, never-reused key `images/<uuidv7>.<ext>` and returns `{ key, url }`; `GET /api/uploads/<key>` streams it publicly with immutable caching, and the Worker also keeps it in Cloudflare's edge cache (`caches.default`, a no-op on `*.workers.dev`). The bucket stays private; `lib/storage.ts` signs requests with `aws4fetch` (path-style URLs, as Neon requires). Without the `AWS_*` variables (as in local development) uploads answer 503. The format comes from the file's magic bytes, never from the client; SVG is rejected. Posts' `coverImage` and projects' `imageUrl` accept either an `/api/uploads/...` path or an http(s) URL (`imageRefSchema`). URL fields use `httpUrlSchema`, never bare `z.url()`, which also accepts `javascript:`.

Tests (`backend/tests/`): `bunfig.toml` preloads `tests/setup.ts`, which sets test env vars and replaces every repository module with the mocks in `tests/fakes.ts` (reset before each test, default "nothing found"; `loginAttempts` is a stateful in-memory fake with the same window rules). Stub per test, e.g. `fakes.posts.findById.mockResolvedValue(...)`. `lib/storage` is replaced by an in-memory `fakeStorage`. When adding a repository or repository method, add it to `fakes.ts` and `setup.ts`.

Conventions:
- Path alias `@/*` → `backend/src/*`.
- Primary keys are UUIDv7 generated app-side (`$defaultFn(() => randomUUIDv7())` from `bun`); route `:id` params are validated with `z.uuid()`.
- Drizzle `casing: "snake_case"` is set in both `drizzle.config.ts` and `db/client.ts` — keep them in sync.
- Bilingual content: posts and projects have an original `lang` (`en` | `pt`; required on create, no default in the API — the column's `en` default only covers rows from before translations) and optional rows in `post_translations` / `project_translations` (managed with `PUT`/`DELETE /api/<entity>/:id/translations/:lang`, listed with `GET …/translations`, all session-only). Public reads take `?lang=`; `services/localize.ts` swaps in the translation when it exists and sets `lang` to the language actually served (project detail also has `contentLang`, since a translation may leave the write-up out). A translation into the original language, or changing `lang` onto an existing translation, is a 409. The frontend always passes the page's language and shows a language mark / note when the original comes back.
- `POST /api/translate` (session only) sends `{ from, to, fields }` to OpenRouter (`lib/translator.ts`, `OPENROUTER_API_KEY` + `OPENROUTER_MODEL`, both optional: without them it answers 503) and returns the fields translated, saving nothing; the admin fills the translation form with it for review. Provider failures map to 502 (`BadGatewayError`). Tests stub `fetch`.
- Projects have an optional Markdown `content` write-up, left out of `GET /api/projects`. `GET /api/posts/:id/adjacent` returns the previous (older) and next (newer) published posts as `{ title, slug }` (404 for drafts).
- Each entity has `GET /api/<entity>/slug/:slug` next to `/:id`. Sibling routes must use the same param name at the same position (`/api/posts/:id` and `/api/posts/:id/tags`); Elysia's router refuses to start otherwise.
- Partial updates with no defined fields skip the DB update (`lib/hasChanges.ts`), because Drizzle throws on an empty `.set()`.
- `GET /api/posts` is paginated (`page`, `limit` ≤ 50, `category`/`tag` slugs) and returns `{ data, meta }` without `content`, with a computed `readingMinutes` (words / 220, at least 1, in SQL). Drafts are listed only for a session that also passes `?drafts=true`; that admin list also takes `status=draft|published`, returns the originals (no `lang` swap) with `translations` (languages) on each item, and adds `meta.counts` `{ all, draft, published }`. `GET /api/projects?admin=true` with a session does the same for projects. `GET /api/categories` and `/api/tags` include `postCount` (drafts included), ordered by name; single-post reads still show drafts to any session. `GET /api/projects` is ordered featured → `order` → newest and accepts `?featured=true`.
- Post tags can be managed two ways: via `tagIds` on post create/update (replaces the full set in a transaction), or via the nested `/api/posts/:id/tags` routes handled by `postTagsService`.
- Posts: `publishedAt` is auto-set to now when a post is created/updated to `published: true` without an explicit `publishedAt`. Deleting a category with posts is blocked (`onDelete: "restrict"`).
