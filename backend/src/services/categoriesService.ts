import { categoriesRepository } from "@/repositories/categoriesRepository";
import type { createCategory, updateCategory } from "@/models/categories";
import { ConflictError, NotFoundError } from "@/errors";
import { hasChanges } from "@/lib/hasChanges";

const notFound = () => new NotFoundError("Category not found");

export const categoriesService = {
  list: () => categoriesRepository.findAll(),

  get: async (id: string) => {
    const category = await categoriesRepository.findById(id)
    if (!category) throw notFound()
    return category
  },

  getBySlug: async (slug: string) => {
    const category = await categoriesRepository.findBySlug(slug)
    if (!category) throw notFound()
    return category
  },

  create: async (category: createCategory) => {
    const existing = await categoriesRepository.findBySlug(category.slug)
    if (existing) throw new ConflictError("Category slug already exists")

    const [created] = await categoriesRepository.create(category)
    return created
  },
  update: async (id: string, category: updateCategory) => {
    const existing = await categoriesRepository.findById(id)
    if (!existing) throw notFound()
    if (category.slug && category.slug !== existing.slug) {
      const categoryWithSlug = await categoriesRepository.findBySlug(category.slug)
      if (categoryWithSlug && categoryWithSlug.id !== id) {
        throw new ConflictError("Category slug already exists")
      }
    }
    if (!hasChanges(category)) return existing
    const [updated] = await categoriesRepository.update(id, category)
    return updated
  },
  delete: async (id: string) => {
    const category = await categoriesRepository.findById(id)
    if (!category) throw notFound()
    if (await categoriesRepository.hasPosts(id)) {
      throw new ConflictError("Cannot delete a category with posts")
    }
    const [deleted] = await categoriesRepository.delete(id)
    return deleted
  },
}
