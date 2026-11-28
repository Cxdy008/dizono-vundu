import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import { db, withRequestDb } from "@/db/client";

const clientModule = join(import.meta.dir, "../src/db/client.ts");

/** Runs a script with a Worker-like env: no DATABASE_URL and no .env to fall back on. */
const runWithoutDatabaseUrl = (script: string) => {
  const cwd = mkdtempSync(join(tmpdir(), "db-client-")); // Bun auto-loads .env from cwd
  try {
    const result = Bun.spawnSync(["bun", "-e", script], {
      cwd,
      env: { PATH: process.env.PATH, JWT_SECRET: "x".repeat(32), NODE_ENV: "production" },
    });
    return { code: result.exitCode, out: result.stdout.toString(), err: result.stderr.toString() };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
};

describe("db client", () => {
  test("loads without a database (Worker global scope has neither a request nor DATABASE_URL)", () => {
    const { code, out, err } = runWithoutDatabaseUrl(`await import(${JSON.stringify(clientModule)}); console.log("loaded")`);
    expect(err).toBe("");
    expect(code).toBe(0);
    expect(out.trim()).toBe("loaded");
  });

  test("outside a request and without DATABASE_URL, a query fails with a clear error", () => {
    const { out } = runWithoutDatabaseUrl(`
      const { db } = await import(${JSON.stringify(clientModule)});
      const { sql } = await import("drizzle-orm");
      try { await db.execute(sql\`select 1\`); console.log("no error"); }
      catch (error) { console.log(String(error.cause?.message ?? error.message)); }
    `);
    expect(out).toContain("DATABASE_URL is not set");
  });

  test("queries inside withRequestDb go to that request's pool", async () => {
    const queries: string[] = [];
    const requestPool = Object.assign(Object.create(Pool.prototype), {
      query: async (config: { text: string } | string) => {
        queries.push(typeof config === "string" ? config : config.text);
        return { rows: [{ answer: 1 }], fields: [], rowCount: 1, command: "SELECT" };
      },
    }) as Pool;

    // Drizzle queries are lazy: they must be awaited inside the request scope.
    const result = await withRequestDb(requestPool, async () => await db.execute(sql`select 1 as answer`));
    expect(queries).toEqual(["select 1 as answer"]);
    expect(result.rows).toEqual([{ answer: 1 }]);
  });

  test("still looks like a pg Pool, which Drizzle requires to open transactions", () => {
    expect(db.$client instanceof Pool).toBe(true);
  });
});
