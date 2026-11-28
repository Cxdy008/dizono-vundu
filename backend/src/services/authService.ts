import { TooManyRequestsError, UnauthorizedError } from "@/errors";
import { hashPassword, verifyPassword } from "@/lib/password";
import type { Login } from "@/models/auth";
import { loginAttemptsRepository } from "@/repositories/loginAttemptsRepository";
import { usersRepository } from "@/repositories/usersRepository";

const INVALID_CREDENTIALS = "Invalid credentials";

// Failed attempts per client within the window before login is blocked.
export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_SECONDS = 15 * 60;

// Verified against when the email is unknown, so both paths take similar time.
// Created lazily (Workers do not allow generating random values at global scope),
// and cached as a plain string: a promise must not be shared across requests.
let dummyHash: string | undefined;
const getDummyHash = async () => (dummyHash ??= await hashPassword("not-a-real-password"));

export const authService = {
  /** Returns the authenticated user's id, or throws. */
  async login({ email, password }: Login, clientKey: string) {
    const retryAfter = await loginAttemptsRepository.retryAfterSeconds(clientKey, LOGIN_MAX_FAILURES);
    if (retryAfter > 0) throw new TooManyRequestsError("Too many login attempts", retryAfter);

    const user = await usersRepository.findByEmail(email);
    const valid = await verifyPassword(password, user?.passwordHash ?? await getDummyHash());

    if (!user || !valid) {
      await loginAttemptsRepository.recordFailure(clientKey, LOGIN_WINDOW_SECONDS);
      throw new UnauthorizedError(INVALID_CREDENTIALS);
    }

    // Successful logins are rare, so they are a cheap moment to tidy up.
    await Promise.all([loginAttemptsRepository.clear(clientKey), loginAttemptsRepository.purgeExpired()]);
    return user.id;
  },

  me: (userId: string) => usersRepository.findPublicById(userId),
};
