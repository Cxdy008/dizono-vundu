# Proposal: evaluate D1 (and R2) to stay within the Workers Free CPU limit

Status: **proposed, not started**

## Context

The API runs on Cloudflare Workers (Free plan) with Postgres on Neon, reached through Hyperdrive, and images in Neon Object Storage. The whole stack is on free tiers today.

The Workers Free plan documents a limit of **10 ms of CPU per request**. Routes that query the database exceed it in production. So far no request has been cut off, but if the limit starts being enforced, those requests fail with error 1102.

## Measurements

Production CPU per request, from `wrangler tail --format json` (`cpuTime`) with a warm isolate, before the per-isolate Drizzle fix:

| Route | Median | Range |
|---|---|---|
| `GET /api/health` (no query) | 3–6 ms | — |
| `GET /api/categories` | 5 ms | 3–25 ms |
| `GET /api/posts` | 16 ms | 11–31 ms |
| `POST /api/auth/login` (failed) | 31 ms | 18–36 ms |

A local workerd profile, made with the V8 inspector on `wrangler dev`, shows where the CPU goes. The data was 30 posts with tags, sampled every 50 µs. Absolute local values run about 1.5–2× production, so the shares are what matter:

- **Drizzle setup on every request.** The client was rebuilt per request, and `extractTablesRelationalConfig` took 28% of CPU on `/health`. This is fixed: Drizzle is now built once per isolate.
- **After that fix there is no single hotspot.** CPU is spread across the `pg` driver (protocol parsing, Buffer operations, socket, per-request pool; about 25%) and V8 internals and GC (about 20–35%). Elysia, CORS and JSON take smaller shares.
- **Drizzle itself is about 1 ms** per request on `/posts`. Replacing it with raw SQL would not meaningfully help.
- **Password hashing is about 4.7 ms locally** (PBKDF2 at 10k iterations). Most of the login's cost comes from its three queries.

## Options

| Option | Cost | Effect on the CPU risk |
|---|---|---|
| Keep the current stack and watch for 1102 errors | none | none. The risk is accepted |
| Workers Paid plan | USD 5/month | removed (30 s CPU limit) |
| Raw SQL instead of Drizzle | medium | ~1 ms. Not worth it |
| **D1 (+ R2)** | ~1 day of migration | **likely the largest gain, but unproven** |

D1 is reached through a binding instead of a TCP connection that speaks the Postgres protocol. It removes the largest identifiable cost, the `pg` driver layer. Read routes plausibly fit under 10 ms. Login probably would not, but it is used by a single admin, so that matters little.

R2 is not needed for CPU, because signing S3 requests is cheap. Its benefits are a native binding with no credentials, and no use of Neon's free network-transfer allowance; edge caching of images already reduces the latter. It only makes sense together with D1, to keep the whole stack on Cloudflare.

## Proposed experiment (before any migration)

1. Create a throwaway D1 database seeded like the profiling data: 3 categories, 5 tags, 30 posts with tags.
2. Upload a **preview version** (`wrangler versions upload`, which does not replace production) where `GET /api/posts` and `GET /api/categories` read from D1 through Drizzle's D1 driver.
3. Send steady traffic to the preview URL and collect `cpuTime` with `wrangler tail --format json`.
4. Compare the medians against the table above, then delete the preview version and the D1 database.

**Decision rule**

- Read routes clearly under 10 ms (median and most samples): migrate.
- Not clearly under: the floor is the runtime and framework, not the database. Choose between accepting the risk and the Paid plan.

## Migration scope (only if the experiment passes)

- **Schema:** rewrite it for SQLite.
  - UUIDs become text.
  - `technologies` (a `varchar[]`) becomes JSON text.
  - Booleans become integers.
  - `timestamptz` and `now()` / `make_interval` in the login rate limiter become SQLite equivalents.
  - Regenerate the migrations.
- **Transactions:** D1 has no interactive transactions. `createWithTags` and `updateWithTags` move to `db.batch()`.
- **Connection layer:** the Hyperdrive binding, the per-request pool, `withRequestDb` and the proxy pool in `db/client.ts` give way to the D1 binding.
- **Storage:** replace `lib/storage.ts` (S3 signing with `aws4fetch`) with an R2 binding. Copy any existing objects.
- **Runtimes:** the Bun entry point and the Docker image stop working as they are, because D1 and R2 only exist on Cloudflare. Local development moves to `wrangler dev`.
- **Data:** export from Neon and import into D1. Neon branching for test environments is lost.

## Risks

- **Platform lock-in:** everything becomes Cloudflare-only.
- **D1 limits:** the Free plan has daily caps on rows read and written. These are generous for a personal blog, but check them against expected traffic.
- **Unproven gain:** the experiment may show the CPU floor is the runtime itself, which is why it comes first.
