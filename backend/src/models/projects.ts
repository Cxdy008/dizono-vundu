import { z } from "zod";

export const projectSchema = z.object({
  title: z.string().trim().min(1),
  slug: z.string().trim().min(1),
  description: z.string().trim().min(1),
  technologies: z.array(z.string().trim().min(1)).min(1),
  githubUrl: z.url(),
  deployUrl: z.url().nullable().optional(),
  imageUrl: z.url().nullable().optional(),
  featured: z.boolean().optional(),
  order: z.number().int().nullable().optional(),
})

export const updateProjectSchema = projectSchema.partial()

export const listProjectsQuerySchema = z.object({
  featured: z.stringbool().optional(),
})

export type createProject = z.infer<typeof projectSchema>
export type updateProject = z.infer<typeof updateProjectSchema>
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>
