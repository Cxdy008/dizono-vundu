import z from "zod";

export const categorySchema = z.object({
  name: z.string().trim().min(1),
  slug: z.string().trim().min(1),
})

export const updateCategorySchema = categorySchema.partial()

export type createCategory = z.infer<typeof categorySchema>
export type updateCategory = z.infer<typeof updateCategorySchema>
