import { TooManyRequestsError, UnauthorizedError } from "@/errors";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createRateLimiter } from "@/lib/rateLimiter";
import type { Login } from "@/models/auth";
import { usersRepository } from "@/repositories/usersRepository";

const INVALID_CREDENTIALS = "Invalid credentials";

// Failed attempts per client before login is temporarily blocked.
export const loginLimiter = createRateLimiter({ limit: 5, windowMs: 15 * 60 * 1000 });

// Verified against when the email is unknown, so both paths take similar time.
// Created lazily (Workers do not allow generating random values at global scope),
// and cached as a plain string: a promise must not be shared across requests.
let dummyHash: string | undefined;
const getDummyHash = async () => (dummyHash ??= await hashPassword("not-a-real-password"));

export const authService = {
  /** Returns the authenticated user's id, or throws. */
  async login({ email, password }: Login, clientKey: string) {
    const retryAfter = loginLimiter.retryAfter(clientKey);
    if (retryAfter > 0) throw new TooManyRequestsError("Too many login attempts", retryAfter);

    const user = await usersRepository.findByEmail(email);
    const valid = await verifyPassword(password, user?.passwordHash ?? await getDummyHash());

    if (!user || !valid) {
      loginLimiter.hit(clientKey);
      throw new UnauthorizedError(INVALID_CREDENTIALS);
    }

    loginLimiter.reset(clientKey);
    return user.id;
  },

  me: (userId: string) => usersRepository.findPublicById(userId),
};
