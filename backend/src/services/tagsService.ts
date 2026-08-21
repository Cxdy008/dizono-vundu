import { ConflictError, NotFoundError } from "@/errors";
import type { CreateTag, UpdateTag } from "@/models/tags";
import { tagsRepository } from "@/repositories/tagsRepository";

export const tagsService = {
  list: () => tagsRepository.findAll(),
  async get(id: string) {
    const tag = await tagsRepository.findById(id);
    if (!tag) throw new NotFoundError("Tag not found");
    return tag;
  },
  async create(tag: CreateTag) {
    if (await tagsRepository.findBySlug(tag.slug)) throw new ConflictError("Tag slug already exists");
    return tagsRepository.create(tag);
  },
  async update(id: string, tag: UpdateTag) {
    const existing = await tagsRepository.findById(id);
    if (!existing) throw new NotFoundError("Tag not found");
    if (tag.slug && tag.slug !== existing.slug) {
      const tagWithSlug = await tagsRepository.findBySlug(tag.slug);
      if (tagWithSlug && tagWithSlug.id !== id) throw new ConflictError("Tag slug already exists");
    }
    return tagsRepository.update(id, tag);
  },
  async delete(id: string) {
    if (!await tagsRepository.findById(id)) throw new NotFoundError("Tag not found");
    return tagsRepository.delete(id);
  },
};
