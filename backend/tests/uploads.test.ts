import { describe, expect, test } from "bun:test";
import { createApp } from "@/app";
import { hashPassword } from "@/lib/password";
import { MAX_UPLOAD_BYTES } from "@/models/uploads";
import { detectImageType } from "@/services/uploadsService";
import { fakes, fakeStorage, storedObjects } from "./fakes";

const app = createApp();
const BASE = "http://localhost/api";
const USER = { id: "0190a0a0-0000-7000-8000-0000000000aa", name: "Admin", email: "admin@example.com" };
const PASSWORD = "a-long-random-test-password";
const passwordHash = await hashPassword(PASSWORD);

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);
const WEBP = new Uint8Array([...new TextEncoder().encode("RIFF"), 0, 0, 0, 0, ...new TextEncoder().encode("WEBPVP8 ")]);
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

const sessionCookie = async () => {
  fakes.users.findByEmail.mockResolvedValue({ ...USER, passwordHash });
  fakes.users.findPublicById.mockResolvedValue(USER);
  const response = await app.handle(new Request(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: USER.email, password: PASSWORD }),
  }));
  return response.headers.get("set-cookie")!.split(";")[0];
};

const upload = (bytes: Uint8Array<ArrayBuffer>, { cookie, type = "image/png", name = "a.png" }: { cookie?: string; type?: string; name?: string } = {}) => {
  const form = new FormData();
  form.append("file", new File([bytes], name, { type }));
  return app.handle(new Request(`${BASE}/uploads`, { method: "POST", body: form, headers: cookie ? { cookie } : {} }));
};

describe("detectImageType", () => {
  test("recognises supported formats by magic bytes", () => {
    expect(detectImageType(PNG)).toBe("png");
    expect(detectImageType(JPEG)).toBe("jpg");
    expect(detectImageType(WEBP)).toBe("webp");
  });

  test("rejects SVG and other content", () => {
    expect(detectImageType(SVG)).toBeNull();
    expect(detectImageType(new TextEncoder().encode("hello"))).toBeNull();
  });
});

describe("POST /api/uploads", () => {
  test("requires a session", async () => {
    expect((await upload(PNG)).status).toBe(401);
    expect(fakeStorage.put).not.toHaveBeenCalled();
  });

  test("stores the image under a generated key and returns its path", async () => {
    const response = await upload(PNG, { cookie: await sessionCookie() });
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.key).toMatch(/^images\/[0-9a-f-]{36}\.png$/);
    expect(body.url).toBe(`/api/uploads/${body.key}`);
    expect(storedObjects.get(body.key)?.contentType).toBe("image/png");
  });

  test("uses the detected type, not the one the client declares", async () => {
    const response = await upload(JPEG, { cookie: await sessionCookie(), type: "image/png", name: "x.png" });
    expect((await response.json()).key).toEndWith(".jpg");
  });

  test("rejects files that are not supported images, even when labelled as one", async () => {
    const response = await upload(SVG, { cookie: await sessionCookie(), type: "image/png" });
    expect(response.status).toBe(415);
    expect(fakeStorage.put).not.toHaveBeenCalled();
  });

  test("rejects files over the size limit", async () => {
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    big.set(PNG);
    expect((await upload(big, { cookie: await sessionCookie() })).status).toBe(422);
    expect(fakeStorage.put).not.toHaveBeenCalled();
  });
});

describe("GET /api/uploads/*", () => {
  test("streams a stored image publicly with immutable caching", async () => {
    const { key } = await (await upload(PNG, { cookie: await sessionCookie() })).json();
    const response = await app.handle(new Request(`${BASE}/uploads/${key}`));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toContain("immutable");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);
  });

  test("404 for unknown keys, and keys we never generate are not looked up", async () => {
    expect((await app.handle(new Request(`${BASE}/uploads/images/0190a0a0-0000-7000-8000-000000000000.png`))).status).toBe(404);
    expect((await app.handle(new Request(`${BASE}/uploads/../secrets.txt`))).status).toBe(404);
    expect((await app.handle(new Request(`${BASE}/uploads/images/evil.svg`))).status).toBe(404);
    expect(fakeStorage.get).toHaveBeenCalledTimes(1);
  });
});

describe("image references on posts and projects", () => {
  test("accept an uploaded path or an absolute URL, and reject anything else", async () => {
    const cookie = await sessionCookie();
    const project = { id: "0190a0a0-0000-7000-8000-000000000010", slug: "p" };
    fakes.projects.findById.mockResolvedValue(project);
    fakes.projects.update.mockImplementation(async (_id: string, changes: object) => [{ ...project, ...changes }]);
    const patch = (imageUrl: string) => app.handle(new Request(`${BASE}/projects/${project.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ imageUrl }),
    }));

    expect((await patch("/api/uploads/images/0190a0a0-0000-7000-8000-000000000001.webp")).status).toBe(200);
    expect((await patch("https://example.com/a.png")).status).toBe(200);
    expect((await patch("/api/uploads/../etc/passwd")).status).toBe(422);
    expect((await patch("javascript:alert(1)")).status).toBe(422);
    expect((await patch("data:text/html,<script>alert(1)</script>")).status).toBe(422);
  });

  test("project links only accept http(s) URLs", async () => {
    const cookie = await sessionCookie();
    const project = { id: "0190a0a0-0000-7000-8000-000000000010", slug: "p" };
    fakes.projects.findById.mockResolvedValue(project);
    fakes.projects.update.mockImplementation(async (_id: string, changes: object) => [{ ...project, ...changes }]);
    const patch = (body: object) => app.handle(new Request(`${BASE}/projects/${project.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify(body),
    }));
    expect((await patch({ githubUrl: "https://github.com/x/y" })).status).toBe(200);
    expect((await patch({ githubUrl: "javascript:alert(1)" })).status).toBe(422);
    expect((await patch({ deployUrl: "javascript:alert(1)" })).status).toBe(422);
  });
});
