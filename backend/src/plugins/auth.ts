import { Elysia } from "elysia";
import { jwt } from "@elysia/jwt";
import { env } from "@/env";
import { usersRepository } from "@/repositories/usersRepository";

export const SESSION_COOKIE = "session";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export const sessionCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  // Only API requests need the session; pages and assets never receive it.
  path: "/api",
} as const;

type Verifier = { verify: (token?: string) => Promise<false | { sub?: string }> };

/** Resolves the session cookie to an existing user's id, or null. */
const readSession = async (verifier: Verifier, token: unknown) => {
  if (typeof token !== "string" || !token) return null;
  const payload = await verifier.verify(token);
  if (!payload || !payload.sub) return null;
  const user = await usersRepository.findPublicById(payload.sub);
  return user?.id ?? null;
};

export const auth = new Elysia({ name: "auth" })
  .use(jwt({ name: "jwt", secret: env.JWT_SECRET, exp: `${SESSION_MAX_AGE_SECONDS}s` }))
  .macro({
    /** Rejects the request with 401 unless there is a valid session. */
    auth: {
      async resolve({ jwt, cookie, status }) {
        const userId = await readSession(jwt, cookie[SESSION_COOKIE]?.value);
        if (!userId) return status(401, { error: "Unauthorized" });
        return { userId };
      },
    },
    /** Exposes the session's user id (or null) without requiring one. */
    optionalAuth: {
      async resolve({ jwt, cookie }) {
        return { userId: await readSession(jwt, cookie[SESSION_COOKIE]?.value) };
      },
    },
  });
