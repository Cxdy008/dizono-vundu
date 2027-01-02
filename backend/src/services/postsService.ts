import { ConflictError, NotFoundError } from "@/errors";
import type { Lang } from "@/models/lang";
import type { CreatePost, ListPostsQuery, PostTranslationInput, UpdatePost } from "@/models/posts";
import { categoriesRepository } from "@/repositories/categoriesRepository";
import { postsRepository } from "@/repositories/postsRepository";
import { tagsRepository } from "@/repositories/tagsRepository";
import { translationsRepository } from "@/repositories/translationsRepository";
import { localizePost, localizePosts, withTranslationLangs } from "./localize";

export type Visibility = { includeDrafts: boolean };

const validateReferences = async (categoryId: string | undefined, tagIds: string[] | undefined) => {
  if (categoryId && !await categoriesRepository.findById(categoryId)) {
    throw new NotFoundError("Category not found");
  }

  if (tagIds) {
    const uniqueTagIds = [...new Set(tagIds)];
    const tags = await tagsRepository.findByIds(uniqueTagIds);
    if (tags.length !== uniqueTagIds.length) throw new NotFoundError("One or more tags were not found");
    return uniqueTagIds;
  }
};

const ensureVisible = <T extends { published: boolean }>(post: T | undefined, { includeDrafts }: Visibility) => {
  if (!post || (!post.published && !includeDrafts)) throw new NotFoundError("Post not found");
  return post;
};

export const postsService = {
  /**
   * With drafts (the admin), the list can be narrowed to one status, always returns the
   * original (no `lang` swap), and adds `translations` and the per-status counts.
   */
  async list({ page, limit, category, tag, lang, status }: ListPostsQuery, { includeDrafts }: Visibility) {
    const [categoryRow, tagRow] = await Promise.all([
      category ? categoriesRepository.findBySlug(category) : undefined,
      tag ? tagsRepository.findBySlug(tag) : undefined,
    ]);

    // An unknown filter slug matches nothing, rather than being ignored.
    const unknownFilter = (category && !categoryRow) || (tag && !tagRow);
    const filters = { publishedOnly: !includeDrafts, categoryId: categoryRow?.id, tagId: tagRow?.id };
    const published = includeDrafts && status ? status === "published" : undefined;
    const { items, total } = unknownFilter
      ? { items: [], total: 0 }
      : await postsRepository.findPage({ ...filters, published }, { page, limit });
    const meta = { page, limit, total, totalPages: Math.ceil(total / limit) };

    if (!includeDrafts) return { data: await localizePosts(items, lang), meta };
    const counts = unknownFilter ? { all: 0, draft: 0, published: 0 } : await postsRepository.countByStatus(filters);
    return { data: await withTranslationLangs(items, "posts"), meta: { ...meta, counts } };
  },
  async get(id: string, visibility: Visibility, lang?: Lang) {
    return localizePost(ensureVisible(await postsRepository.findById(id), visibility), lang);
  },
  async getBySlug(slug: string, visibility: Visibility, lang?: Lang) {
    return localizePost(ensureVisible(await postsRepository.findBySlug(slug), visibility), lang);
  },
  /** Previous (older) and next (newer) published posts. Drafts have no neighbours: 404. */
  async adjacent(id: string, lang?: Lang) {
    const post = ensureVisible(await postsRepository.findById(id), { includeDrafts: false });
    if (!post.publishedAt) return { previous: null, next: null };
    const { previous, next } = await postsRepository.findAdjacent({ id: post.id, publishedAt: post.publishedAt });
    const found = [previous, next].filter((p) => p !== null);
    const localized = new Map((await localizePosts(found.map((p) => ({ ...p, summary: "" })), lang)).map((p) => [p.id, p]));
    const link = (p: typeof previous) => (p ? { title: localized.get(p.id)!.title, slug: p.slug, lang: localized.get(p.id)!.lang } : null);
    return { previous: link(previous), next: link(next) };
  },
  /** All translations of a post (for the admin). */
  async translations(id: string) {
    if (!await postsRepository.findById(id)) throw new NotFoundError("Post not found");
    return translationsRepository.listForPost(id);
  },
  async putTranslation(id: string, lang: Lang, input: PostTranslationInput) {
    const post = await postsRepository.findById(id);
    if (!post) throw new NotFoundError("Post not found");
    if (post.lang === lang) throw new ConflictError(`The post is already written in ${lang}`);
    const [row] = await translationsRepository.upsertPost({ postId: id, lang, ...input });
    return row;
  },
  async deleteTranslation(id: string, lang: Lang) {
    const [row] = await translationsRepository.deletePost(id, lang);
    if (!row) throw new NotFoundError("Translation not found");
    return row;
  },
  async create({ tagIds, ...post }: CreatePost) {
    const normalizedTagIds = await validateReferences(post.categoryId, tagIds) ?? [];
    if (await postsRepository.findBySlug(post.slug)) throw new ConflictError("Post slug already exists");

    const created = await postsRepository.createWithTags({
      ...post,
      publishedAt: post.published && !post.publishedAt ? new Date() : post.publishedAt,
    }, normalizedTagIds);
    return this.get(created.id, { includeDrafts: true });
  },
  async update(id: string, { tagIds, ...post }: UpdatePost) {
    const existing = await postsRepository.findById(id);
    if (!existing) throw new NotFoundError("Post not found");
    const normalizedTagIds = await validateReferences(post.categoryId, tagIds);
    if (post.slug && post.slug !== existing.slug) {
      const postWithSlug = await postsRepository.findBySlug(post.slug);
      if (postWithSlug && postWithSlug.id !== id) throw new ConflictError("Post slug already exists");
    }
    if (post.lang && post.lang !== existing.lang && await translationsRepository.findPost(id, post.lang)) {
      throw new ConflictError(`A ${post.lang} translation exists; delete it before making ${post.lang} the original`);
    }

    await postsRepository.updateWithTags(id, {
      ...post,
      publishedAt: post.published === true && !post.publishedAt && !existing.published
        ? new Date()
        : post.publishedAt,
    }, normalizedTagIds);
    return this.get(id, { includeDrafts: true });
  },
  async delete(id: string) {
    if (!await postsRepository.findById(id)) throw new NotFoundError("Post not found");
    const [deleted] = await postsRepository.delete(id);
    return deleted;
  },
};
