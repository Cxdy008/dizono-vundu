import type { createCategory, updateCategory } from "@/models/categories"
import { db } from "@/db/client"
import { categories } from "@/db/schema/categories"
import { asc, eq, getTableColumns, sql } from "drizzle-orm"
import { posts } from "@/db/schema/posts"

export const categoriesRepository = {
  /** Every category with how many posts (drafts included) it holds, by name. */
  findAll: () => db.select({ ...getTableColumns(categories), postCount: sql<number>`count(${posts.id})::int` })
    .from(categories).leftJoin(posts, eq(posts.categoryId, categories.id))
    .groupBy(categories.id).orderBy(asc(categories.name)),
  findById: (id: string) => db.query.categories.findFirst({
    where: (categories, {eq}) => eq(categories.id, id),
  }),
  findBySlug: (slug: string) => db.query.categories.findFirst({
    where: (categories, {eq}) => eq(categories.slug, slug),
  }),
  hasPosts: (id: string) => db.query.posts.findFirst({
    where: (posts, { eq }) => eq(posts.categoryId, id),
    columns: { id: true },
  }),
  create: (category: createCategory) =>
    db.insert(categories).values(category).returning(),
  update: (id: string, category: updateCategory) =>
    db.update(categories).set(category).where(eq(categories.id, id)).returning(),
  delete: (id: string) =>
    db.delete(categories).where(eq(categories.id, id)).returning(),
}
