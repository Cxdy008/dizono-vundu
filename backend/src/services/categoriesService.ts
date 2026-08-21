import { categoriesRepository } from "@/repositories/categoriesRepository";
import { createCategory, updateCategory } from "@/models/categories";

export const categoriesService = {
  list: () => categoriesRepository.findAll(),

  get: async (id: string) => {
    const category = await categoriesRepository.findById(id)
    if (!category) throw new Error("Category not found")
    return category
  },

  create: async (category: createCategory) => {
    const existing = await categoriesRepository.findBySlug(category.slug)
    if (existing) throw new Error("Category already exists")

    const created = await categoriesRepository.create(category)
    return created
  },
  update: async (id: string, category: updateCategory) => {
    const post = await categoriesRepository.findById(id)
    if (!post) throw new Error("Category not found")
    return await categoriesRepository.update(id, category)
  },
  delete: async (id: string) => {
    const post = await categoriesRepository.findById(id)
    if (!post) throw new Error("Category not found")
    return categoriesRepository.delete(id)
  },
}
