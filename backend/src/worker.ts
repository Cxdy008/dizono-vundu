// Cloudflare Workers entry point.
import { CloudflareAdapter } from "elysia/adapter/cloudflare-worker";
import { Pool } from "pg";
import { createApp } from "./app";
import { withRequestDb } from "./db/client";
import { UPLOADS_PATH } from "./models/uploads";

const app = createApp({ adapter: CloudflareAdapter }).compile();

/**
 * Uploaded images are immutable (keys are never reused), so they are kept in
 * Cloudflare's edge cache and Neon storage egress is paid once per location.
 * Note: the Cache API is a no-op on *.workers.dev; it works on a custom domain.
 */
const isUploadRead = (request: Request) =>
  request.method === "GET" && new URL(request.url).pathname.startsWith(UPLOADS_PATH);

export default {
  async fetch(request, env, ctx) {
    const cacheable = isUploadRead(request);
    if (cacheable) {
      const cached = await caches.default.match(request);
      if (cached) return cached;
    }

    // Hyperdrive pools the real database connections, so a per-request pool is
    // cheap. pg connects lazily, so requests that never query open nothing.
    const pool = new Pool({ connectionString: env.HYPERDRIVE.connectionString, max: 3 });
    try {
      const response = await withRequestDb(pool, () => app.fetch(request));
      if (cacheable && response.status === 200) ctx.waitUntil(caches.default.put(request, response.clone()));
      return response;
    } finally {
      ctx.waitUntil(pool.end());
    }
  },
} satisfies ExportedHandler<Env>;
