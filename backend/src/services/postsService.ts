import { ConflictError, NotFoundError } from "@/errors";
import type { CreatePost, UpdatePost } from "@/models/posts";
import { categoriesRepository } from "@/repositories/categoriesRepository";
import { postsRepository } from "@/repositories/postsRepository";
import { tagsRepository } from "@/repositories/tagsRepository";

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

export const postsService = {
  list: () => postsRepository.findAll(),
  async get(id: string) {
    const post = await postsRepository.findById(id);
    if (!post) throw new NotFoundError("Post not found");
    return post;
  },
  async create({ tagIds, ...post }: CreatePost) {
    const normalizedTagIds = await validateReferences(post.categoryId, tagIds) ?? [];
    if (await postsRepository.findBySlug(post.slug)) throw new ConflictError("Post slug already exists");

    const created = await postsRepository.createWithTags({
      ...post,
      publishedAt: post.published && !post.publishedAt ? new Date() : post.publishedAt,
    }, normalizedTagIds);
    return this.get(created.id);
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
    return this.get(id);
  },
  async delete(id: string) {
    if (!await postsRepository.findById(id)) throw new NotFoundError("Post not found");
    return postsRepository.delete(id);
  },
};
