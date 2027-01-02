import { z } from "zod";
import { langSchema } from "./lang";
import { httpUrlSchema, imageRefSchema } from "./uploads";

export const projectSchema = z.object({
  title: z.string().trim().min(1),
  slug: z.string().trim().min(1),
  description: z.string().trim().min(1),
  content: z.string().trim().min(1).nullable().optional(),
  technologies: z.array(z.string().trim().min(1)).min(1),
  githubUrl: httpUrlSchema,
  deployUrl: httpUrlSchema.nullable().optional(),
  imageUrl: imageRefSchema.nullable().optional(),
  // Chosen when creating, never defaulted (see postSchema).
  lang: langSchema,
  featured: z.boolean().optional(),
  order: z.number().int().nullable().optional(),
})

export const updateProjectSchema = projectSchema.partial()

export const listProjectsQuerySchema = z.object({
  featured: z.stringbool().optional(),
  /** The admin's list: originals plus their translation languages. Only honoured for a session. */
  admin: z.stringbool().optional(),
  lang: langSchema.optional(),
})

export const projectTranslationSchema = z.object({
  title: z.string().trim().min(1).nullable().optional(),
  description: z.string().trim().min(1),
  content: z.string().trim().min(1).nullable().optional(),
})
export type ProjectTranslationInput = z.infer<typeof projectTranslationSchema>

export type createProject = z.infer<typeof projectSchema>
export type updateProject = z.infer<typeof updateProjectSchema>
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>
