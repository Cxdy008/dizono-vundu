import { beforeEach, mock } from "bun:test";
import { fakeStorage, fakes, resetFakes } from "./fakes";

// Must be set before src/env.ts is first imported.
Object.assign(Bun.env, {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://test:test@localhost:1/test",
  JWT_SECRET: "test-secret-that-is-at-least-32-characters-long",
  CORS_ORIGIN: "http://localhost:5173",
});

const repositories = {
  "../src/repositories/postsRepository": { postsRepository: fakes.posts },
  "../src/repositories/postTagsRepository": { postTagsRepository: fakes.postTags },
  "../src/repositories/categoriesRepository": { categoriesRepository: fakes.categories },
  "../src/repositories/tagsRepository": { tagsRepository: fakes.tags },
  "../src/repositories/projectsRepository": { projectsRepository: fakes.projects },
  "../src/repositories/translationsRepository": { translationsRepository: fakes.translations },
  "../src/repositories/usersRepository": { usersRepository: fakes.users },
  "../src/repositories/loginAttemptsRepository": { loginAttemptsRepository: fakes.loginAttempts },
};

for (const [path, exports] of Object.entries(repositories)) mock.module(path, () => exports);
mock.module("../src/lib/storage", () => ({ storage: fakeStorage }));

beforeEach(resetFakes);
