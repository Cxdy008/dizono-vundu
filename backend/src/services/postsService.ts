import { ConflictError, NotFoundError } from "@/errors";
import type { CreatePost, ListPostsQuery, UpdatePost } from "@/models/posts";
import { categoriesRepository } from "@/repositories/categoriesRepository";
import { postsRepository } from "@/repositories/postsRepository";
import { tagsRepository } from "@/repositories/tagsRepository";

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
  async list({ page, limit, category, tag }: ListPostsQuery, { includeDrafts }: Visibility) {
    const [categoryRow, tagRow] = await Promise.all([
      category ? categoriesRepository.findBySlug(category) : undefined,
      tag ? tagsRepository.findBySlug(tag) : undefined,
    ]);

    // An unknown filter slug matches nothing, rather than being ignored.
    const { items, total } = (category && !categoryRow) || (tag && !tagRow)
      ? { items: [], total: 0 }
      : await postsRepository.findPage(
        { publishedOnly: !includeDrafts, categoryId: categoryRow?.id, tagId: tagRow?.id },
        { page, limit },
      );

    return {
      data: items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  },
  async get(id: string, visibility: Visibility) {
    return ensureVisible(await postsRepository.findById(id), visibility);
  },
  async getBySlug(slug: string, visibility: Visibility) {
    return ensureVisible(await postsRepository.findBySlug(slug), visibility);
  },
  /** Previous (older) and next (newer) published posts. Drafts have no neighbours: 404. */
  async adjacent(id: string) {
    const post = ensureVisible(await postsRepository.findById(id), { includeDrafts: false });
    if (!post.publishedAt) return { previous: null, next: null };
    return postsRepository.findAdjacent({ id: post.id, publishedAt: post.publishedAt });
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
