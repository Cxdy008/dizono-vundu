import { Elysia } from "elysia";
import { env } from "@/env";
import { loginSchema } from "@/models/auth";
import { auth, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, sessionCookieOptions } from "@/plugins/auth";
import { authService } from "@/services/authService";

const clientKey = (request: Request, server: { requestIP(r: Request): { address: string } | null } | null) => {
  if (env.TRUST_PROXY) {
    const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded) return forwarded;
  }
  return server?.requestIP(request)?.address ?? "unknown";
};

export const authController = new Elysia({ prefix: "/auth" })
  .use(auth)
  .post("/login", async ({ body, jwt, cookie, request, server, set }) => {
    const userId = await authService.login(body, clientKey(request, server));
    cookie[SESSION_COOKIE].set({
      ...sessionCookieOptions,
      value: await jwt.sign({ sub: userId }),
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    set.status = 204;
  }, { body: loginSchema })
  .post("/logout", ({ cookie, set }) => {
    cookie[SESSION_COOKIE].set({ ...sessionCookieOptions, value: "", maxAge: 0 });
    set.status = 204;
  })
  .get("/me", ({ userId }) => authService.me(userId), { auth: true });
