// Applies pending migrations at runtime, without drizzle-kit (a dev dependency).
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

// Migrations need a direct connection: Neon's pooled one (PgBouncer, transaction
// mode) breaks session-level statements. Fall back to DATABASE_URL elsewhere.
const url = Bun.env.DATABASE_URL_UNPOOLED ?? Bun.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const db = drizzle(url);
await migrate(db, { migrationsFolder: new URL("./migrations", import.meta.url).pathname });
await db.$client.end();
console.log("Migrations applied");
