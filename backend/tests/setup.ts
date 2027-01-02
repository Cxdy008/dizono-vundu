import { beforeEach, mock } from "bun:test";
import { fakeStorage, fakes, resetFakes } from "./fakes";

// Must be set before src/env.ts is first imported.
Object.assign(Bun.env, {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://test:test@localhost:1/test",
  JWT_SECRET: "test-secret-that-is-at-least-32-characters-long",
  CORS_ORIGIN: "http://localhost:5173",
});
// Bun loads the local .env into tests too: external services configured there (OpenRouter,
// object storage) must never be reached from a test. Tests that need them configure `env` themselves.
for (const key of ["OPENROUTER_API_KEY", "OPENROUTER_MODEL", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_ENDPOINT_URL_S3", "AWS_REGION"]) {
  delete Bun.env[key];
}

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
