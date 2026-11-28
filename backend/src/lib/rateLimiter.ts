type Entry = { count: number; resetAt: number };

/**
 * Fixed-window, in-memory rate limiter. Good enough for a single instance;
 * state is lost on restart and not shared between processes.
 */
export const createRateLimiter = ({ limit, windowMs, now = Date.now }: {
  limit: number;
  windowMs: number;
  now?: () => number;
}) => {
  const entries = new Map<string, Entry>();

  const current = (key: string) => {
    const entry = entries.get(key);
    if (entry && entry.resetAt > now()) return entry;
    entries.delete(key);
    return undefined;
  };

  return {
    /** Seconds until the key may try again, or 0 if it is not blocked. */
    retryAfter(key: string) {
      const entry = current(key);
      if (!entry || entry.count < limit) return 0;
      return Math.ceil((entry.resetAt - now()) / 1000);
    },
    hit(key: string) {
      if (entries.size > 10_000) {
        for (const [k, e] of entries) if (e.resetAt <= now()) entries.delete(k);
      }
      const entry = current(key);
      if (entry) entry.count++;
      else entries.set(key, { count: 1, resetAt: now() + windowMs });
    },
    reset(key: string) {
      entries.delete(key);
    },
  };
};
