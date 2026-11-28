import { AsyncLocalStorage } from "node:async_hooks";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/env";
import { schema } from "./schema";

const requestPool = new AsyncLocalStorage<Pool>();
let processPool: Pool | undefined;

/**
 * The pool for the current request (Worker) or the process (Bun). Workers cannot
 * share I/O objects (connections) across requests, so the Worker entry point opens
 * one pool per request; the Bun entry point uses a single process-wide pool.
 */
const currentPool = (): Pool => {
  const scoped = requestPool.getStore();
  if (scoped) return scoped;
  if (!env.DATABASE_URL) throw new Error("No database bound to this request and DATABASE_URL is not set");
  return (processPool ??= new Pool({ connectionString: env.DATABASE_URL }));
};

/**
 * A stable stand-in for the current pool. It lets Drizzle be built once per isolate:
 * building it per request re-runs extractTablesRelationalConfig over the whole schema,
 * which profiling showed costing CPU on every request, including ones with no query.
 * It reports Pool's prototype so Drizzle's `instanceof Pool` check (used to check out
 * a dedicated client for transactions) still holds.
 *
 * It must not need a pool just to be inspected: drizzle() reads `constructor` at
 * module load, when a Worker has no request and no DATABASE_URL. Outside a request,
 * methods resolve the pool only when called.
 */
const poolForCurrentRequest = new Proxy({} as Pool, {
  get(_, property) {
    if (property === "constructor") return Pool;
    const scoped = requestPool.getStore();
    if (scoped) {
      const value = Reflect.get(scoped, property, scoped);
      return typeof value === "function" ? value.bind(scoped) : value;
    }
    const value = Reflect.get(Pool.prototype, property);
    if (typeof value !== "function") return value;
    return (...args: unknown[]) => {
      const pool = currentPool();
      return (Reflect.get(pool, property, pool) as (...a: unknown[]) => unknown).apply(pool, args);
    };
  },
  getPrototypeOf: () => Pool.prototype,
});

export const db = drizzle(poolForCurrentRequest, { schema, casing: "snake_case" });

export type Database = typeof db;

/** Runs `fn` with `pool` as the database connection for the current request. */
export const withRequestDb = <T>(pool: Pool, fn: () => T) => requestPool.run(pool, fn);
