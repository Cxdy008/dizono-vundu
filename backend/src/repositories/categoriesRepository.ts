import { createCategory, updateCategory, updateCategorySchema } from "@/models/categories"
import { db } from "@/db/client"
import { categories } from "@/db/schema/categories"
import { eq } from "drizzle-orm"

export const categoriesRepository = {
  findAll: () => db.select().from(categories),
  findById: (id: string) => db.query.categories.findFirst({
    where: (categories, {eq}) => eq(categories.id, id),
  }),
  findBySlug: (slug: string) => db.query.categories.findFirst({
    where: (categories, {eq}) => eq(categories.slug, slug),
  }),
  create: (category: createCategory) =>
    db.insert(categories).values(category).returning(),
  update: (id: string, category: updateCategory) =>
    db.update(categories).set(category).where(eq(categories.id, id)).returning(),
  delete: (id: string) =>
    db.delete(categories).where(eq(categories.id, id)).returning(),
}
