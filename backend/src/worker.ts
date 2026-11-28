// Cloudflare Workers entry point.
import { CloudflareAdapter } from "elysia/adapter/cloudflare-worker";
import { Pool } from "pg";
import { createApp } from "./app";
import { withRequestDb } from "./db/client";

const app = createApp({ adapter: CloudflareAdapter }).compile();

export default {
  async fetch(request, env, ctx) {
    // Hyperdrive pools the real database connections, so a per-request pool is
    // cheap. pg connects lazily, so requests that never query open nothing.
    const pool = new Pool({ connectionString: env.HYPERDRIVE.connectionString, max: 3 });
    try {
      return await withRequestDb(pool, () => app.fetch(request));
    } finally {
      ctx.waitUntil(pool.end());
    }
  },
} satisfies ExportedHandler<Env>;
