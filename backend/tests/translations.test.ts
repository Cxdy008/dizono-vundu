import { describe, expect, test } from "bun:test";
import { ConflictError, NotFoundError } from "@/errors";
import { postsService } from "@/services/postsService";
import { projectsService } from "@/services/projectsService";
import { fakes } from "./fakes";

const POST_ID = "0190a0a0-0000-7000-8000-000000000003";
const OTHER_ID = "0190a0a0-0000-7000-8000-000000000004";
const PROJECT_ID = "0190a0a0-0000-7000-8000-000000000009";

const post = { id: POST_ID, lang: "en", slug: "live", title: "Title", summary: "Summary", content: "Body", published: true, publishedAt: new Date() };
const ptRow = { postId: POST_ID, lang: "pt", title: "Título", summary: "Resumo", content: "Texto" };
const project = { id: PROJECT_ID, lang: "en", slug: "p", title: "Name", description: "What it is", content: "## Why" };

describe("reading posts in a language", () => {
  test("serves the translation when it exists, with lang set to it", async () => {
    fakes.posts.findBySlug.mockResolvedValue(post);
    fakes.translations.findPost.mockResolvedValue(ptRow);
    expect(await postsService.getBySlug("live", { includeDrafts: false }, "pt"))
      .toMatchObject({ lang: "pt", title: "Título", summary: "Resumo", content: "Texto", slug: "live" });
  });

  test("falls back to the original, still saying its language", async () => {
    fakes.posts.findBySlug.mockResolvedValue(post);
    expect(await postsService.getBySlug("live", { includeDrafts: false }, "pt")).toMatchObject({ lang: "en", title: "Title" });
  });

  test("asking for the original language skips the lookup", async () => {
    fakes.posts.findBySlug.mockResolvedValue(post);
    await postsService.getBySlug("live", { includeDrafts: false }, "en");
    expect(fakes.translations.findPost).not.toHaveBeenCalled();
  });

  test("the list swaps title, summary and reading time only for translated posts", async () => {
    fakes.posts.findPage.mockResolvedValue({
      items: [{ ...post, readingMinutes: 4 }, { ...post, id: OTHER_ID, readingMinutes: 7 }, { ...post, id: "pt-original", lang: "pt", readingMinutes: 2 }],
      total: 3,
    });
    fakes.translations.postsIn.mockResolvedValue([{ postId: POST_ID, title: "Título", summary: "Resumo", readingMinutes: 5 }]);
    const { data } = await postsService.list({ page: 1, limit: 10, lang: "pt" }, { includeDrafts: false });
    expect(fakes.translations.postsIn).toHaveBeenCalledWith([POST_ID, OTHER_ID], "pt");
    expect(data.map((p) => [p.lang, p.title, p.readingMinutes])).toEqual([["pt", "Título", 5], ["en", "Title", 7], ["pt", "Title", 2]]);
  });

  test("previous / next titles follow the language too", async () => {
    fakes.posts.findById.mockResolvedValue(post);
    fakes.posts.findAdjacent.mockResolvedValue({ previous: { id: OTHER_ID, lang: "en", title: "Older", slug: "older" }, next: null });
    fakes.translations.postsIn.mockResolvedValue([{ postId: OTHER_ID, title: "Mais antigo", summary: "", readingMinutes: 1 }]);
    expect<unknown>(await postsService.adjacent(POST_ID, "pt")).toEqual({ previous: { title: "Mais antigo", slug: "older", lang: "pt" }, next: null });
  });
});

describe("writing post translations", () => {
  test("upserts a translation into another language", async () => {
    fakes.posts.findById.mockResolvedValue(post);
    fakes.translations.upsertPost.mockResolvedValue([ptRow]);
    expect<unknown>(await postsService.putTranslation(POST_ID, "pt", { title: "Título", summary: "Resumo", content: "Texto" })).toEqual(ptRow);
    expect(fakes.translations.upsertPost).toHaveBeenCalledWith({ postId: POST_ID, lang: "pt", title: "Título", summary: "Resumo", content: "Texto" });
  });

  test("a translation into the original language is a conflict", async () => {
    fakes.posts.findById.mockResolvedValue(post);
    await expect(postsService.putTranslation(POST_ID, "en", { title: "T", summary: "S", content: "C" })).rejects.toBeInstanceOf(ConflictError);
  });

  test("404 for a missing post or translation", async () => {
    await expect(postsService.putTranslation(POST_ID, "pt", { title: "T", summary: "S", content: "C" })).rejects.toBeInstanceOf(NotFoundError);
    await expect(postsService.deleteTranslation(POST_ID, "pt")).rejects.toBeInstanceOf(NotFoundError);
  });

  test("changing the original language onto an existing translation is a conflict", async () => {
    fakes.posts.findById.mockResolvedValue(post);
    fakes.translations.findPost.mockResolvedValue(ptRow);
    await expect(postsService.update(POST_ID, { lang: "pt" })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe("projects in a language", () => {
  test("a translation without a write-up keeps the original's and says so in contentLang", async () => {
    fakes.projects.findBySlug.mockResolvedValue(project);
    fakes.translations.findProject.mockResolvedValue({ projectId: PROJECT_ID, lang: "pt", title: null, description: "O que é", content: null });
    expect(await projectsService.getBySlug("p", "pt"))
      .toMatchObject({ lang: "pt", title: "Name", description: "O que é", content: "## Why", contentLang: "en" });
  });

  test("the list swaps title and description, keeping the original title when none is given", async () => {
    fakes.projects.findAll.mockResolvedValue([project]);
    fakes.translations.projectsIn.mockResolvedValue([{ projectId: PROJECT_ID, title: null, description: "O que é" }]);
    expect(await projectsService.list({ lang: "pt" })).toMatchObject([{ lang: "pt", title: "Name", description: "O que é" }]);
    expect(fakes.projects.findAll).toHaveBeenCalledWith({});
  });

  test("a translation into the original language is a conflict", async () => {
    fakes.projects.findById.mockResolvedValue(project);
    await expect(projectsService.putTranslation(PROJECT_ID, "en", { description: "x" })).rejects.toBeInstanceOf(ConflictError);
  });
});
