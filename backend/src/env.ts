import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  // Required by the Bun entry point; the Worker connects through Hyperdrive instead.
  DATABASE_URL: z.url().startsWith("postgresql://").optional(),
  JWT_SECRET: z.string().min(32),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  // Header carrying the real client IP, set by a trusted proxy in front of the app
  // (e.g. "cf-connecting-ip" on Cloudflare, "x-forwarded-for" behind nginx).
  // Leave unset when clients connect directly, so the header cannot be spoofed.
  CLIENT_IP_HEADER: z.string().toLowerCase().optional(),
});

// process.env works in Bun and in Workers (nodejs_compat populates it from vars and secrets).
export const env = envSchema.parse(process.env);
