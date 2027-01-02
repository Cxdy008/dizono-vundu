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
  // Neon Object Storage (S3-compatible), injected by `neon env pull` under AWS-standard names.
  // Optional so the API still starts without it; uploads then fail with a clear error.
  AWS_ACCESS_KEY_ID: z.string().min(1).optional(),
  AWS_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  AWS_ENDPOINT_URL_S3: z.url().optional(),
  AWS_REGION: z.string().min(1).optional(),
  STORAGE_BUCKET: z.string().min(1).default("uploads"),
  // OpenRouter, for draft translations in the admin. Optional: without a key the
  // translate route answers 503 and the admin says automatic translation is off.
  OPENROUTER_API_KEY: z.string().min(1).optional(),
  // Any OpenRouter model id (e.g. "provider/model"); required together with the key.
  OPENROUTER_MODEL: z.string().min(1).optional(),
});

// process.env works in Bun and in Workers (nodejs_compat populates it from vars and secrets).
export const env = envSchema.parse(process.env);
