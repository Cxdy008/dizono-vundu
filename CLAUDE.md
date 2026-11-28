# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Personal website / blog monorepo with two independent packages, each with its own `bun.lock` and `node_modules`:

- `backend/` — REST API: Bun + Elysia + Drizzle ORM (PostgreSQL) + Zod.
- `frontend/` — React 19 + Vite + TypeScript. Currently still the Vite starter template.

The data model (users, categories, tags, posts, projects, post_tags) is documented as a Mermaid ER diagram in `docs/erm.md`. `USER` is in the diagram but not implemented yet. Both Dockerfiles are empty placeholders.

## Commands

Run the database first (Postgres 18, exposed on host port **5435**, credentials `admin`/`admin`, db `blog`):

```sh
docker compose up -d db
```

Backend (run from `backend/`; requires `backend/.env` with `DATABASE_URL=postgresql://...`, validated by Zod in `src/env.ts`):

```sh
bun install
bun run dev          # watch mode, serves on :3000 (OpenAPI docs via @elysia/openapi at /openapi)
bun run db:generate  # generate a migration from schema changes into src/db/migrations
bun run db:migrate   # apply migrations
```

Frontend (run from `frontend/`):

```sh
bun install
bun run dev
bun run build        # tsc -b && vite build
bun run lint
```

There is no test suite in either package yet.

## Backend architecture

Strict layering per entity, each layer exported as a plain object literal (no classes):

`controllers/` → `services/` → `repositories/` → `db/`

- **controllers/** — Elysia instances defining routes; each is `.use()`d in `src/index.ts`. Request validation uses Zod schemas directly in Elysia route options (`params`, `body`). Every handler wraps its service call in `try/catch` and returns `errorResponse(error, set)` from `controllers/http.ts`.
- **services/** — business rules: existence checks, slug uniqueness, reference validation. They signal failure by throwing `NotFoundError` / `ConflictError` from `src/errors.ts`; `errorResponse` maps these to 404 / 409, and also maps Postgres codes `23505` (unique) and `23503` (FK) to 409. Anything else becomes 500.
- **repositories/** — only layer that touches `db`. Uses the Drizzle relational query API (`db.query.x.findFirst/findMany` with `with:`) for reads, and the query builder for writes with `.returning()` (so writes return arrays — callers destructure `[row]`). Multi-table writes (e.g. post + tags) use `db.transaction`.
- **models/** — Zod input schemas (`xSchema` for create, `updateXSchema` = partial) and inferred types.
- **db/schema/** — one file per table plus its `relations()`. New tables must be added to both the `schema` object and the re-exports in `db/schema/index.ts`; the relational query API depends on the `schema` object passed to `drizzle()` in `db/client.ts`.

Conventions:
- Path alias `@/*` → `backend/src/*`.
- Primary keys are UUIDv7 generated app-side (`$defaultFn(() => randomUUIDv7())` from `bun`); route `:id` params are validated with `z.uuid()`.
- Drizzle `casing: "snake_case"` is set in both `drizzle.config.ts` and `db/client.ts` — keep them in sync.
- Post tags can be managed two ways: via `tagIds` on post create/update (replaces the full set in a transaction), or via the nested `/posts/:postId/tags` routes handled by `postTagsService`.
- Posts: `publishedAt` is auto-set to now when a post is created/updated to `published: true` without an explicit `publishedAt`. Deleting a category with posts is blocked (`onDelete: "restrict"`).
