import { ConflictError, NotFoundError } from "@/errors";
import { postTagsRepository } from "@/repositories/postTagsRepository";
import { postsRepository } from "@/repositories/postsRepository";
import { tagsRepository } from "@/repositories/tagsRepository";

export const postTagsService = {
  async list(postId: string) {
    if (!await postsRepository.findById(postId)) throw new NotFoundError("Post not found");
    return postTagsRepository.findByPostId(postId);
  },
  async create(postId: string, tagId: string) {
    if (!await postsRepository.findById(postId)) throw new NotFoundError("Post not found");
    if (!await tagsRepository.findById(tagId)) throw new NotFoundError("Tag not found");
    const existing = await postTagsRepository.findByPostId(postId);
    if (existing.some((postTag) => postTag.tagId === tagId)) throw new ConflictError("Tag is already assigned to this post");
    return postTagsRepository.create(postId, tagId);
  },
  async delete(postId: string, tagId: string) {
    const [deleted] = await postTagsRepository.delete(postId, tagId);
    if (!deleted) throw new NotFoundError("Post tag not found");
    return deleted;
  },
};
