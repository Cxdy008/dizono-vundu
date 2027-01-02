import { describe, expect, test } from "bun:test";
import { createApp } from "@/app";

const app = createApp();
import { hashPassword } from "@/lib/password";
import { LOGIN_MAX_FAILURES, LOGIN_WINDOW_SECONDS } from "@/services/authService";
import { fakes } from "./fakes";

const BASE = "http://localhost/api";
const USER = { id: "0190a0a0-0000-7000-8000-0000000000aa", name: "Admin", email: "admin@example.com" };
const PASSWORD = "correct horse battery staple";
const passwordHash = await hashPassword(PASSWORD);

const request = (method: string, path: string, { body, cookie }: { body?: unknown; cookie?: string } = {}) =>
  app.handle(new Request(BASE + path, {
    method,
    headers: {
      ...(body !== undefined && { "content-type": "application/json" }),
      ...(cookie && { cookie }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }));

const login = (password = PASSWORD) =>
  request("POST", "/auth/login", { body: { email: USER.email, password } });

const sessionCookie = async () => {
  fakes.users.findByEmail.mockResolvedValue({ ...USER, passwordHash });
  fakes.users.findPublicById.mockResolvedValue(USER);
  const response = await login();
  return response.headers.get("set-cookie")!.split(";")[0];
};


describe("auth", () => {
  test("login sets an httpOnly session cookie", async () => {
    fakes.users.findByEmail.mockResolvedValue({ ...USER, passwordHash });
    const response = await login();
    expect(response.status).toBe(204);
    const cookie = response.headers.get("set-cookie")!;
    expect(cookie).toStartWith("session=");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/api");
  });

  test("wrong password and unknown email give the same 401", async () => {
    fakes.users.findByEmail.mockResolvedValue({ ...USER, passwordHash });
    const wrongPassword = await login("nope");
    fakes.users.findByEmail.mockResolvedValue(undefined);
    const unknownEmail = await login();

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(await wrongPassword.json()).toEqual(await unknownEmail.json());
  });

  test("login is rate limited after repeated failures", async () => {
    for (let i = 0; i < LOGIN_MAX_FAILURES; i++) expect((await login("nope")).status).toBe(401);
    const response = await login("nope");
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(Number(response.headers.get("retry-after"))).toBeLessThanOrEqual(LOGIN_WINDOW_SECONDS);
  });

  test("a blocked client is not let in even with the right password", async () => {
    for (let i = 0; i < LOGIN_MAX_FAILURES; i++) await login("nope");
    fakes.users.findByEmail.mockResolvedValue({ ...USER, passwordHash });
    expect((await login()).status).toBe(429);
  });

  test("a successful login clears the failure count", async () => {
    fakes.users.findByEmail.mockResolvedValue({ ...USER, passwordHash });
    for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) await login("nope");
    expect((await login()).status).toBe(204);
    expect(fakes.loginAttempts.clear).toHaveBeenCalled();
    expect(fakes.loginAttempts.purgeExpired).toHaveBeenCalled();
    for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) await login("nope");
    expect((await login()).status).toBe(204);
  });

  test("/auth/me requires a session", async () => {
    expect((await request("GET", "/auth/me")).status).toBe(401);
    const cookie = await sessionCookie();
    const response = await request("GET", "/auth/me", { cookie });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(USER);
  });

  test("a session for a user that no longer exists is rejected", async () => {
    const cookie = await sessionCookie();
    fakes.users.findPublicById.mockResolvedValue(undefined);
    expect((await request("GET", "/auth/me", { cookie })).status).toBe(401);
  });

  test("a tampered token is rejected", async () => {
    const cookie = await sessionCookie();
    expect((await request("GET", "/auth/me", { cookie: cookie + "x" })).status).toBe(401);
  });
});

describe("route protection", () => {
  const category = { name: "Dev", slug: "dev" };

  test("writes are rejected without a session", async () => {
    const response = await request("POST", "/categories", { body: category });
    expect(response.status).toBe(401);
    expect(fakes.categories.create).not.toHaveBeenCalled();
  });

  test("writes succeed with a session", async () => {
    const cookie = await sessionCookie();
    fakes.categories.create.mockResolvedValue([{ id: "c1", ...category }]);
    const response = await request("POST", "/categories", { body: category, cookie });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: "c1", ...category });
  });

  test("reads are public", async () => {
    fakes.projects.findAll.mockResolvedValue([]);
    expect((await request("GET", "/projects")).status).toBe(200);
  });

  test("the admin project list (originals + translation languages) needs a session", async () => {
    const project = { id: "0190a0a0-0000-7000-8000-00000000000a", lang: "en", title: "P", description: "D" };
    fakes.projects.findAll.mockResolvedValue([project]);
    fakes.translations.projectLangs.mockResolvedValue([{ id: project.id, lang: "pt" }]);
    const anonymous = await (await request("GET", "/projects?admin=true")).json();
    expect(anonymous[0].translations).toBeUndefined();
    const cookie = await sessionCookie();
    const admin = await (await request("GET", "/projects?admin=true&lang=pt", { cookie })).json();
    expect(admin[0]).toMatchObject({ lang: "en", title: "P", translations: ["pt"] });
  });

  test("anonymous post listing only requests published posts", async () => {
    fakes.posts.findPage.mockResolvedValue({ items: [], total: 0 });
    await request("GET", "/posts?page=2&limit=5");
    expect(fakes.posts.findPage).toHaveBeenCalledWith({ publishedOnly: true }, { page: 2, limit: 5 });
  });

  test("a session sees the public listing unless it asks for drafts", async () => {
    const cookie = await sessionCookie();
    fakes.posts.findPage.mockResolvedValue({ items: [], total: 0 });
    await request("GET", "/posts", { cookie });
    expect(fakes.posts.findPage).toHaveBeenCalledWith({ publishedOnly: true }, { page: 1, limit: 10 });
  });

  test("a session listing with ?drafts=true includes drafts", async () => {
    const cookie = await sessionCookie();
    fakes.posts.findPage.mockResolvedValue({ items: [], total: 0 });
    await request("GET", "/posts?drafts=true", { cookie });
    expect(fakes.posts.findPage).toHaveBeenCalledWith({ publishedOnly: false }, { page: 1, limit: 10 });
  });

  test("?drafts=true without a session still only lists published posts", async () => {
    fakes.posts.findPage.mockResolvedValue({ items: [], total: 0 });
    await request("GET", "/posts?drafts=true");
    expect(fakes.posts.findPage).toHaveBeenCalledWith({ publishedOnly: true }, { page: 1, limit: 10 });
  });
});

describe("posts and projects reads", () => {
  test("GET /posts/:id/adjacent is public and validates the id", async () => {
    fakes.posts.findById.mockResolvedValue({ id: "0190a0a0-0000-7000-8000-000000000003", published: true, publishedAt: new Date() });
    fakes.posts.findAdjacent.mockResolvedValue({ previous: null, next: { title: "Newer", slug: "newer" } });
    const ok = await request("GET", "/posts/0190a0a0-0000-7000-8000-000000000003/adjacent");
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ previous: null, next: { title: "Newer", slug: "newer" } });
    expect((await request("GET", "/posts/not-a-uuid/adjacent")).status).toBe(422);
  });

  test("a project accepts and clears an optional Markdown write-up", async () => {
    const cookie = await sessionCookie();
    const project = { id: "0190a0a0-0000-7000-8000-000000000009", slug: "p" };
    fakes.projects.findById.mockResolvedValue(project);
    fakes.projects.update.mockResolvedValue([{ ...project, content: "## Why" }]);
    expect((await request("PATCH", `/projects/${project.id}`, { body: { content: "## Why" }, cookie })).status).toBe(200);
    expect(fakes.projects.update).toHaveBeenCalledWith(project.id, { content: "## Why" });
    fakes.projects.update.mockResolvedValue([{ ...project, content: null }]);
    expect((await request("PATCH", `/projects/${project.id}`, { body: { content: null }, cookie })).status).toBe(200);
    expect((await request("PATCH", `/projects/${project.id}`, { body: { content: "   " }, cookie })).status).toBe(422);
  });
});

describe("original language", () => {
  test("creating a post or project without choosing its language is refused", async () => {
    const cookie = await sessionCookie();
    const post = { title: "T", slug: "t", summary: "S", content: "C", categoryId: "0190a0a0-0000-7000-8000-000000000001" };
    expect((await request("POST", "/posts", { body: post, cookie })).status).toBe(422);
    const project = { title: "P", slug: "p", description: "D", technologies: ["Go"], githubUrl: "https://github.com/x" };
    expect((await request("POST", "/projects", { body: project, cookie })).status).toBe(422);
    fakes.projects.create.mockResolvedValue([{ ...project, id: "0190a0a0-0000-7000-8000-000000000009", lang: "pt" }]);
    expect((await request("POST", "/projects", { body: { ...project, lang: "pt" }, cookie })).status).toBe(201);
  });
});

describe("translations over HTTP", () => {
  test("reads accept ?lang and reject unknown languages", async () => {
    fakes.projects.findAll.mockResolvedValue([]);
    expect((await request("GET", "/projects?lang=pt")).status).toBe(200);
    expect((await request("GET", "/projects?lang=fr")).status).toBe(422);
  });

  test("writing a translation needs a session", async () => {
    const id = "0190a0a0-0000-7000-8000-000000000003";
    const body = { title: "Título", summary: "Resumo", content: "Texto" };
    expect((await request("PUT", `/posts/${id}/translations/pt`, { body })).status).toBe(401);
    const cookie = await sessionCookie();
    fakes.posts.findById.mockResolvedValue({ id, lang: "en" });
    fakes.translations.upsertPost.mockResolvedValue([{ postId: id, lang: "pt", ...body }]);
    expect((await request("PUT", `/posts/${id}/translations/pt`, { body, cookie })).status).toBe(200);
    expect((await request("PUT", `/posts/${id}/translations/fr`, { body, cookie })).status).toBe(422);
  });
});

describe("POST /translate", () => {
  test("needs a session, validates languages, and says 503 when not configured", async () => {
    const body = { from: "en", to: "pt", fields: { title: "Hi" } };
    expect((await request("POST", "/translate", { body })).status).toBe(401);
    const cookie = await sessionCookie();
    expect((await request("POST", "/translate", { body: { ...body, to: "en" }, cookie })).status).toBe(422);
    expect((await request("POST", "/translate", { body: { ...body, fields: { title: " " } }, cookie })).status).toBe(422);
    expect((await request("POST", "/translate", { body, cookie })).status).toBe(503);
  });
});

describe("routing and errors", () => {
  test("routes only exist under /api, leaving the rest of the origin to the frontend", async () => {
    fakes.projects.findAll.mockResolvedValue([]);
    expect((await app.handle(new Request("http://localhost/projects"))).status).toBe(404);
    expect((await request("GET", "/projects")).status).toBe(200);
  });

  test("slug routes take precedence over id routes", async () => {
    fakes.tags.findBySlug.mockResolvedValue({ id: "t1", name: "Bun", slug: "bun" });
    const response = await request("GET", "/tags/slug/bun");
    expect(response.status).toBe(200);
    expect(fakes.tags.findBySlug).toHaveBeenCalledWith("bun");
  });

  test("domain errors become JSON responses", async () => {
    const response = await request("GET", "/tags/0190a0a0-0000-7000-8000-000000000999");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Tag not found" });
  });

  test("invalid ids are rejected before reaching the service", async () => {
    const response = await request("GET", "/tags/not-a-uuid");
    expect(response.status).toBe(422);
    expect(fakes.tags.findById).not.toHaveBeenCalled();
  });

  test("project fields can be cleared with null", async () => {
    const cookie = await sessionCookie();
    const project = { id: "0190a0a0-0000-7000-8000-000000000010", slug: "p" };
    fakes.projects.findById.mockResolvedValue(project);
    fakes.projects.update.mockResolvedValue([{ ...project, deployUrl: null }]);
    const response = await request("PATCH", `/projects/${project.id}`, { body: { deployUrl: null }, cookie });
    expect(response.status).toBe(200);
    expect(fakes.projects.update).toHaveBeenCalledWith(project.id, { deployUrl: null });
  });

  test("CORS allows the configured origin with credentials", async () => {
    const response = await app.handle(new Request(BASE + "/health", {
      headers: { origin: "http://localhost:5173" },
    }));
    expect(response.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
    expect(response.headers.get("access-control-allow-credentials")).toBe("true");
  });
});
