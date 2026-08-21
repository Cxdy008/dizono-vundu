import z from "zod";

const postFieldsSchema = z.object({
  title: z.string().trim().min(1),
  slug: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  content: z.string().min(1),
  coverImage: z.url().nullable().optional(),
  published: z.boolean().optional(),
  publishedAt: z.coerce.date().nullable().optional(),
  categoryId: z.uuid(),
});

export const postSchema = postFieldsSchema.extend({
  tagIds: z.array(z.uuid()).default([]),
});

export const updatePostSchema = postFieldsSchema.partial().extend({
  tagIds: z.array(z.uuid()).optional(),
});

export type CreatePost = z.infer<typeof postSchema>;
export type UpdatePost = z.infer<typeof updatePostSchema>;
