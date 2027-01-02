import { describe, expect, test } from "bun:test";
import { ConflictError, NotFoundError } from "@/errors";
import { postsService } from "@/services/postsService";
import { fakes } from "./fakes";

const CATEGORY_ID = "0190a0a0-0000-7000-8000-000000000001";
const TAG_ID = "0190a0a0-0000-7000-8000-000000000002";
const POST_ID = "0190a0a0-0000-7000-8000-000000000003";

const draft = { id: POST_ID, slug: "draft", published: false, publishedAt: null };
const published = { id: POST_ID, slug: "live", published: true, publishedAt: new Date() };

const newPost = {
  lang: "pt" as const,
  title: "Title",
  slug: "title",
  summary: "Summary",
  content: "Content",
  categoryId: CATEGORY_ID,
  tagIds: [],
};

describe("postsService visibility", () => {
  test("hides drafts from anonymous readers", async () => {
    fakes.posts.findBySlug.mockResolvedValue(draft);
    await expect(postsService.getBySlug("draft", { includeDrafts: false })).rejects.toBeInstanceOf(NotFoundError);
  });

  test("shows drafts to an authenticated session", async () => {
    fakes.posts.findById.mockResolvedValue(draft);
    expect(await postsService.get(POST_ID, { includeDrafts: true })).toMatchObject(draft);
  });

  test("list only asks for published posts when drafts are excluded", async () => {
    fakes.posts.findPage.mockResolvedValue({ items: [published], total: 1 });
    await postsService.list({ page: 1, limit: 10 }, { includeDrafts: false });
    expect(fakes.posts.findPage).toHaveBeenCalledWith({ publishedOnly: true }, { page: 1, limit: 10 });
  });
});

describe("postsService.list", () => {
  test("returns pagination metadata", async () => {
    fakes.posts.findPage.mockResolvedValue({ items: [published], total: 21 });
    const result = await postsService.list({ page: 2, limit: 10 }, { includeDrafts: false });
    expect(result.meta).toEqual({ page: 2, limit: 10, total: 21, totalPages: 3 });
  });

  test("with drafts (admin): narrows by status, adds counts and translation languages, keeps originals", async () => {
    fakes.posts.findPage.mockResolvedValue({ items: [{ ...published, lang: "en" }], total: 1 });
    fakes.posts.countByStatus.mockResolvedValue({ all: 5, draft: 2, published: 3 });
    fakes.translations.postLangs.mockResolvedValue([{ id: published.id, lang: "pt" }]);
    const result = await postsService.list({ page: 1, limit: 10, status: "published", lang: "pt" }, { includeDrafts: true });
    expect(fakes.posts.findPage).toHaveBeenCalledWith(expect.objectContaining({ publishedOnly: false, published: true }), { page: 1, limit: 10 });
    expect(fakes.posts.countByStatus).toHaveBeenCalledWith(expect.not.objectContaining({ published: true }));
    expect(fakes.translations.postsIn).not.toHaveBeenCalled();
    expect(result.meta).toEqual({ page: 1, limit: 10, total: 1, totalPages: 1, counts: { all: 5, draft: 2, published: 3 } });
    expect(result.data[0]).toMatchObject({ lang: "en", translations: ["pt"] });
  });

  test("without a session the status filter is ignored", async () => {
    fakes.posts.findPage.mockResolvedValue({ items: [], total: 0 });
    await postsService.list({ page: 1, limit: 10, status: "draft" }, { includeDrafts: false });
    expect(fakes.posts.findPage).toHaveBeenCalledWith(expect.objectContaining({ publishedOnly: true, published: undefined }), { page: 1, limit: 10 });
  });

  test("resolves category and tag slugs to ids", async () => {
    fakes.categories.findBySlug.mockResolvedValue({ id: CATEGORY_ID });
    fakes.tags.findBySlug.mockResolvedValue({ id: TAG_ID });
    fakes.posts.findPage.mockResolvedValue({ items: [], total: 0 });
    await postsService.list({ page: 1, limit: 10, category: "dev", tag: "bun" }, { includeDrafts: false });
    expect(fakes.posts.findPage).toHaveBeenCalledWith(
      { publishedOnly: true, categoryId: CATEGORY_ID, tagId: TAG_ID },
      { page: 1, limit: 10 },
    );
  });

  test("an unknown filter slug returns an empty page without querying posts", async () => {
    const result = await postsService.list({ page: 1, limit: 10, tag: "nope" }, { includeDrafts: false });
    expect(result.data).toEqual([]);
    expect(result.meta.total).toBe(0);
    expect(fakes.posts.findPage).not.toHaveBeenCalled();
  });
});

describe("postsService.create", () => {
  test("rejects a duplicate slug", async () => {
    fakes.categories.findById.mockResolvedValue({ id: CATEGORY_ID });
    fakes.posts.findBySlug.mockResolvedValue(published);
    await expect(postsService.create(newPost)).rejects.toBeInstanceOf(ConflictError);
  });

  test("rejects an unknown category", async () => {
    await expect(postsService.create(newPost)).rejects.toThrow("Category not found");
  });

  test("rejects unknown tags", async () => {
    fakes.categories.findById.mockResolvedValue({ id: CATEGORY_ID });
    fakes.tags.findByIds.mockResolvedValue([]);
    await expect(postsService.create({ ...newPost, tagIds: [TAG_ID] })).rejects.toThrow("One or more tags were not found");
  });

  test("sets publishedAt when created as published", async () => {
    fakes.categories.findById.mockResolvedValue({ id: CATEGORY_ID });
    fakes.posts.createWithTags.mockResolvedValue({ id: POST_ID });
    fakes.posts.findById.mockResolvedValue(published);

    await postsService.create({ ...newPost, published: true });

    const [values] = fakes.posts.createWithTags.mock.calls[0];
    expect(values.publishedAt).toBeInstanceOf(Date);
  });

  test("de-duplicates tag ids", async () => {
    fakes.categories.findById.mockResolvedValue({ id: CATEGORY_ID });
    fakes.tags.findByIds.mockResolvedValue([{ id: TAG_ID }]);
    fakes.posts.createWithTags.mockResolvedValue({ id: POST_ID });
    fakes.posts.findById.mockResolvedValue(published);

    await postsService.create({ ...newPost, tagIds: [TAG_ID, TAG_ID] });

    expect(fakes.posts.createWithTags.mock.calls[0][1]).toEqual([TAG_ID]);
  });
});

describe("postsService.update", () => {
  test("sets publishedAt when a draft is published", async () => {
    fakes.posts.findById.mockResolvedValue(draft);
    await postsService.update(POST_ID, { published: true });
    const [, values] = fakes.posts.updateWithTags.mock.calls[0];
    expect(values.publishedAt).toBeInstanceOf(Date);
  });

  test("allows keeping its own slug", async () => {
    fakes.posts.findById.mockResolvedValue(published);
    fakes.posts.findBySlug.mockResolvedValue(published);
    await postsService.update(POST_ID, { slug: "live" });
    expect(fakes.posts.updateWithTags).toHaveBeenCalled();
  });

  test("404 for a missing post", async () => {
    await expect(postsService.update(POST_ID, { title: "x" })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("postsService.adjacent", () => {
  test("returns the older and newer published posts", async () => {
    fakes.posts.findById.mockResolvedValue(published);
    fakes.posts.findAdjacent.mockResolvedValue({ previous: { title: "Older", slug: "older" }, next: null });
    expect<unknown>(await postsService.adjacent(POST_ID)).toEqual({ previous: { title: "Older", slug: "older" }, next: null });
    expect(fakes.posts.findAdjacent).toHaveBeenCalledWith({ id: POST_ID, publishedAt: published.publishedAt });
  });

  test("a draft has no neighbours, even for a session: 404", async () => {
    fakes.posts.findById.mockResolvedValue(draft);
    await expect(postsService.adjacent(POST_ID)).rejects.toBeInstanceOf(NotFoundError);
    expect(fakes.posts.findAdjacent).not.toHaveBeenCalled();
  });

  test("404 for a missing post", async () => {
    await expect(postsService.adjacent(POST_ID)).rejects.toBeInstanceOf(NotFoundError);
  });
});
