import { AsyncLocalStorage } from "node:async_hooks";
import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import { env } from "@/env";
import { schema } from "./schema";

const createDb = (connection: string | Pool) =>
  typeof connection === "string"
    ? drizzle(connection, { schema, casing: "snake_case" })
    : drizzle(connection, { schema, casing: "snake_case" });

export type Database = ReturnType<typeof createDb>;

const requestDb = new AsyncLocalStorage<Database>();
let processDb: Database | undefined;

/**
 * Runs `fn` with a database bound to the current request. Workers cannot share
 * I/O objects (connections) across requests, so the Worker entry point opens
 * one per request; the Bun entry point uses a single process-wide pool instead.
 */
export const withRequestDb = <T>(pool: Pool, fn: () => T) => requestDb.run(createDb(pool), fn);

const currentDb = (): Database => {
  const scoped = requestDb.getStore();
  if (scoped) return scoped;
  if (!env.DATABASE_URL) throw new Error("No database bound to this request and DATABASE_URL is not set");
  return (processDb ??= createDb(env.DATABASE_URL));
};

/** The database for the current request (Worker) or process (Bun). */
export const db = new Proxy({} as Database, {
  get(_, property) {
    const target = currentDb();
    const value = Reflect.get(target, property, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
});
