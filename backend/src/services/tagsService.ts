import { ConflictError, NotFoundError } from "@/errors";
import { hasChanges } from "@/lib/hasChanges";
import type { CreateTag, UpdateTag } from "@/models/tags";
import { tagsRepository } from "@/repositories/tagsRepository";

const notFound = () => new NotFoundError("Tag not found");

export const tagsService = {
  list: () => tagsRepository.findAll(),
  async get(id: string) {
    const tag = await tagsRepository.findById(id);
    if (!tag) throw notFound();
    return tag;
  },
  async getBySlug(slug: string) {
    const tag = await tagsRepository.findBySlug(slug);
    if (!tag) throw notFound();
    return tag;
  },
  async create(tag: CreateTag) {
    if (await tagsRepository.findBySlug(tag.slug)) throw new ConflictError("Tag slug already exists");
    const [created] = await tagsRepository.create(tag);
    return created;
  },
  async update(id: string, tag: UpdateTag) {
    const existing = await tagsRepository.findById(id);
    if (!existing) throw notFound();
    if (tag.slug && tag.slug !== existing.slug) {
      const tagWithSlug = await tagsRepository.findBySlug(tag.slug);
      if (tagWithSlug && tagWithSlug.id !== id) throw new ConflictError("Tag slug already exists");
    }
    if (!hasChanges(tag)) return existing;
    const [updated] = await tagsRepository.update(id, tag);
    return updated;
  },
  async delete(id: string) {
    if (!await tagsRepository.findById(id)) throw notFound();
    const [deleted] = await tagsRepository.delete(id);
    return deleted;
  },
};
