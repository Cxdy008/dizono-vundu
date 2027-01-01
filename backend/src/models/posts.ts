import z from "zod";
import { langSchema } from "./lang";
import { imageRefSchema } from "./uploads";

const postFieldsSchema = z.object({
  title: z.string().trim().min(1),
  slug: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  content: z.string().min(1),
  coverImage: imageRefSchema.nullable().optional(),
  lang: langSchema.optional(),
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

export const listPostsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  category: z.string().trim().min(1).optional(),
  tag: z.string().trim().min(1).optional(),
  /** Include drafts in the list. Only honoured for a session; the public site never asks. */
  drafts: z.stringbool().optional(),
  lang: langSchema.optional(),
});

export const postTranslationSchema = z.object({
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  content: z.string().min(1),
});
export type PostTranslationInput = z.infer<typeof postTranslationSchema>;

export type ListPostsQuery = z.infer<typeof listPostsQuerySchema>;
