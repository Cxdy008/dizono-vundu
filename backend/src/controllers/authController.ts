import { Elysia } from "elysia";
import { env } from "@/env";
import { loginSchema } from "@/models/auth";
import { auth, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, sessionCookieOptions } from "@/plugins/auth";
import { authService } from "@/services/authService";

const clientKey = (request: Request, server: { requestIP(r: Request): { address: string } | null } | null) => {
  if (env.CLIENT_IP_HEADER) {
    const forwarded = request.headers.get(env.CLIENT_IP_HEADER)?.split(",")[0]?.trim();
    if (forwarded) return forwarded;
  }
  return server?.requestIP(request)?.address ?? "unknown";
};

// An explicit null body: 204 must not carry one (Workers warns otherwise).
// Elysia still merges the session cookie into this response.
const noContent = () => new Response(null, { status: 204 });

export const authController = new Elysia({ prefix: "/auth" })
  .use(auth)
  .post("/login", async ({ body, jwt, cookie, request, server }) => {
    const userId = await authService.login(body, clientKey(request, server));
    cookie[SESSION_COOKIE].set({
      ...sessionCookieOptions,
      value: await jwt.sign({ sub: userId }),
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    return noContent();
  }, { body: loginSchema })
  .post("/logout", ({ cookie }) => {
    cookie[SESSION_COOKIE].set({ ...sessionCookieOptions, value: "", maxAge: 0 });
    return noContent();
  })
  .get("/me", ({ userId }) => authService.me(userId), { auth: true });
