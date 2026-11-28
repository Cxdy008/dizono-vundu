import { defineConfig } from "drizzle-kit"

// Only the database URL is needed here, so this does not go through the full
// app env validation in src/env.ts.
// Prefer Neon's direct (non-pooled) connection for schema work.
const url = Bun.env.DATABASE_URL_UNPOOLED ?? Bun.env.DATABASE_URL
if (!url) throw new Error("DATABASE_URL is not set")

export default defineConfig({
  schema: "./src/db/schema/**",
  out: "./src/db/migrations",
  dialect: "postgresql",
  dbCredentials: { url },
  casing: "snake_case",
})
