import { categoriesRepository } from "@/repositories/categoriesRepository";
import type { createCategory, updateCategory } from "@/models/categories";
import { ConflictError, NotFoundError } from "@/errors";

export const categoriesService = {
  list: () => categoriesRepository.findAll(),

  get: async (id: string) => {
    const category = await categoriesRepository.findById(id)
    if (!category) throw new NotFoundError("Category not found")
    return category
  },

  create: async (category: createCategory) => {
    const existing = await categoriesRepository.findBySlug(category.slug)
    if (existing) throw new ConflictError("Category slug already exists")

    const created = await categoriesRepository.create(category)
    return created
  },
  update: async (id: string, category: updateCategory) => {
    const existing = await categoriesRepository.findById(id)
    if (!existing) throw new NotFoundError("Category not found")
    if (category.slug && category.slug !== existing.slug) {
      const categoryWithSlug = await categoriesRepository.findBySlug(category.slug)
      if (categoryWithSlug && categoryWithSlug.id !== id) {
        throw new ConflictError("Category slug already exists")
      }
    }
    return await categoriesRepository.update(id, category)
  },
  delete: async (id: string) => {
    const category = await categoriesRepository.findById(id)
    if (!category) throw new NotFoundError("Category not found")
    if (await categoriesRepository.hasPosts(id)) {
      throw new ConflictError("Cannot delete a category with posts")
    }
    return categoriesRepository.delete(id)
  },
}
