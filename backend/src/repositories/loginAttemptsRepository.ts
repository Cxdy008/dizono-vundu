import { db } from "@/db/client";
import { loginAttempts } from "@/db/schema";
import { and, eq, gte, gt, lte, sql } from "drizzle-orm";

const isExpired = sql`${loginAttempts.resetAt} <= now()`;

export const loginAttemptsRepository = {
  /** Seconds until `key` may try again, or 0 if it has fewer than `limit` failures in the window. */
  async retryAfterSeconds(key: string, limit: number) {
    const [row] = await db
      .select({ seconds: sql<number>`ceil(extract(epoch from ${loginAttempts.resetAt} - now()))::int` })
      .from(loginAttempts)
      .where(and(eq(loginAttempts.key, key), gte(loginAttempts.failures, limit), gt(loginAttempts.resetAt, sql`now()`)));
    return row?.seconds ?? 0;
  },

  /** Counts a failure atomically, starting a new window if the previous one expired. */
  recordFailure: (key: string, windowSeconds: number) => {
    const windowEnd = sql`now() + make_interval(secs => ${windowSeconds})`;
    return db.insert(loginAttempts)
      .values({ key, failures: 1, resetAt: windowEnd })
      .onConflictDoUpdate({
        target: loginAttempts.key,
        set: {
          failures: sql`case when ${isExpired} then 1 else ${loginAttempts.failures} + 1 end`,
          resetAt: sql`case when ${isExpired} then ${windowEnd} else ${loginAttempts.resetAt} end`,
        },
      });
  },

  clear: (key: string) => db.delete(loginAttempts).where(eq(loginAttempts.key, key)),

  /** Removes rows whose window ended, so the table does not grow without bound. */
  purgeExpired: () => db.delete(loginAttempts).where(lte(loginAttempts.resetAt, sql`now()`)),
};
