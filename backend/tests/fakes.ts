import { mock, type Mock } from "bun:test";

type AnyFn = (...args: any[]) => any;
type FakeRepo<K extends string> = Record<K, Mock<AnyFn>>;

const fakeRepo = <K extends string>(...methods: K[]) =>
  Object.fromEntries(methods.map((m) => [m, mock()])) as FakeRepo<K>;

/** In-memory stand-ins for the repositories; tests stub what they need. */
export const fakes = {
  posts: fakeRepo("findPage", "countByStatus", "findById", "findBySlug", "findAdjacent", "createWithTags", "updateWithTags", "delete"),
  postTags: fakeRepo("findByPostId", "create", "delete", "replaceForPost"),
  categories: fakeRepo("findAll", "findById", "findBySlug", "hasPosts", "create", "update", "delete"),
  tags: fakeRepo("findAll", "findById", "findBySlug", "findByIds", "create", "update", "delete"),
  projects: fakeRepo("findAll", "findById", "findBySlug", "create", "update", "delete"),
  translations: fakeRepo("postLangs", "projectLangs", "postsIn", "findPost", "listForPost", "upsertPost", "deletePost", "projectsIn", "findProject", "listForProject", "upsertProject", "deleteProject"),
  users: fakeRepo("findByEmail", "findPublicById", "upsert"),
  loginAttempts: fakeRepo("retryAfterSeconds", "recordFailure", "clear", "purgeExpired"),
};

/** In-memory object storage: key -> stored bytes and content type. */
export const storedObjects = new Map<string, { body: Uint8Array<ArrayBuffer>; contentType: string }>();
export const fakeStorage = {
  put: mock(async (key: string, body: ArrayBuffer, contentType: string) => {
    storedObjects.set(key, { body: new Uint8Array(body), contentType });
  }),
  get: mock(async (key: string) => {
    const object = storedObjects.get(key);
    return object
      ? new Response(object.body, { headers: { "content-length": String(object.body.byteLength), etag: '"fake"' } })
      : null;
  }),
};

/** Stateful stand-in for login_attempts, following the same fixed-window rules. */
const loginAttemptRows = new Map<string, { failures: number; resetAt: number }>();
const live = (key: string) => {
  const row = loginAttemptRows.get(key);
  return row && row.resetAt > Date.now() ? row : undefined;
};
const useInMemoryLoginAttempts = () => {
  loginAttemptRows.clear();
  fakes.loginAttempts.retryAfterSeconds.mockImplementation(async (key: string, limit: number) => {
    const row = live(key);
    return row && row.failures >= limit ? Math.ceil((row.resetAt - Date.now()) / 1000) : 0;
  });
  fakes.loginAttempts.recordFailure.mockImplementation(async (key: string, windowSeconds: number) => {
    const row = live(key);
    if (row) row.failures++;
    else loginAttemptRows.set(key, { failures: 1, resetAt: Date.now() + windowSeconds * 1000 });
  });
  fakes.loginAttempts.clear.mockImplementation(async (key: string) => { loginAttemptRows.delete(key); });
};

/** Restores every fake to "returns undefined" between tests. */
export const resetFakes = () => {
  for (const repo of Object.values(fakes)) {
    for (const fn of Object.values(repo)) fn.mockReset().mockImplementation(async () => undefined);
  }
  // List-returning lookups default to "nothing found", like the real ones.
  fakes.tags.findByIds.mockImplementation(async () => []);
  fakes.postTags.findByPostId.mockImplementation(async () => []);
  for (const fn of ["postLangs", "projectLangs", "postsIn", "projectsIn", "listForPost", "listForProject", "upsertPost", "upsertProject", "deletePost", "deleteProject"] as const) {
    fakes.translations[fn].mockImplementation(async () => []);
  }
  fakes.posts.countByStatus.mockImplementation(async () => ({ all: 0, draft: 0, published: 0 }));
  useInMemoryLoginAttempts();
  storedObjects.clear();
  fakeStorage.put.mockClear();
  fakeStorage.get.mockClear();
};
