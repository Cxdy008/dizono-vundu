import { integer, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";

/**
 * Failed login attempts per client key (IP), in a fixed window. Kept in the
 * database so every Worker isolate and process sees the same count.
 */
export const loginAttempts = pgTable("login_attempts", {
  key: varchar("key").primaryKey(),
  failures: integer("failures").notNull(),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});
