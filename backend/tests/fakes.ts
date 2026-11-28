import { mock, type Mock } from "bun:test";

type AnyFn = (...args: any[]) => any;
type FakeRepo<K extends string> = Record<K, Mock<AnyFn>>;

const fakeRepo = <K extends string>(...methods: K[]) =>
  Object.fromEntries(methods.map((m) => [m, mock()])) as FakeRepo<K>;

/** In-memory stand-ins for the repositories; tests stub what they need. */
export const fakes = {
  posts: fakeRepo("findPage", "findById", "findBySlug", "createWithTags", "updateWithTags", "delete"),
  postTags: fakeRepo("findByPostId", "create", "delete", "replaceForPost"),
  categories: fakeRepo("findAll", "findById", "findBySlug", "hasPosts", "create", "update", "delete"),
  tags: fakeRepo("findAll", "findById", "findBySlug", "findByIds", "create", "update", "delete"),
  projects: fakeRepo("findAll", "findById", "findBySlug", "create", "update", "delete"),
  users: fakeRepo("findByEmail", "findPublicById", "upsert"),
};

/** Restores every fake to "returns undefined" between tests. */
export const resetFakes = () => {
  for (const repo of Object.values(fakes)) {
    for (const fn of Object.values(repo)) fn.mockReset().mockImplementation(async () => undefined);
  }
  // List-returning lookups default to "nothing found", like the real ones.
  fakes.tags.findByIds.mockImplementation(async () => []);
  fakes.postTags.findByPostId.mockImplementation(async () => []);
};
