import { TooManyRequestsError, UnauthorizedError } from "@/errors";
import { createRateLimiter } from "@/lib/rateLimiter";
import type { Login } from "@/models/auth";
import { usersRepository } from "@/repositories/usersRepository";

const INVALID_CREDENTIALS = "Invalid credentials";

// Failed attempts per client before login is temporarily blocked.
export const loginLimiter = createRateLimiter({ limit: 5, windowMs: 15 * 60 * 1000 });

// Verified against when the email is unknown, so both paths take similar time.
const dummyHash = Bun.password.hash("not-a-real-password");

export const authService = {
  hashPassword: (password: string) => Bun.password.hash(password),

  /** Returns the authenticated user's id, or throws. */
  async login({ email, password }: Login, clientKey: string) {
    const retryAfter = loginLimiter.retryAfter(clientKey);
    if (retryAfter > 0) throw new TooManyRequestsError("Too many login attempts", retryAfter);

    const user = await usersRepository.findByEmail(email);
    const valid = await Bun.password.verify(password, user?.passwordHash ?? await dummyHash);

    if (!user || !valid) {
      loginLimiter.hit(clientKey);
      throw new UnauthorizedError(INVALID_CREDENTIALS);
    }

    loginLimiter.reset(clientKey);
    return user.id;
  },

  me: (userId: string) => usersRepository.findPublicById(userId),
};
