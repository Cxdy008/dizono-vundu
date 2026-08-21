import { z } from "zod";

export const projectSchema = z.object({
  title: z.string().trim().min(1),
  slug: z.string().trim().min(1),
  description: z.string().trim().min(1),
  technologies: z.array(z.string().trim().min(1)).min(1),
  githubUrl: z.url(),
  deployUrl: z.url().optional(),
  imageUrl: z.url().optional(),
  featured: z.boolean().optional(),
  order: z.number().int().optional(),
})

export const updateProjectSchema = projectSchema.partial()

export type createProject = z.infer<typeof projectSchema>
export type updateProject = z.infer<typeof updateProjectSchema>
