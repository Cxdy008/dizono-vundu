import { z } from "zod";

export const ProjectSchema = z.object({
  title: z.string().nonoptional(),
  slug: z.string().nonoptional(),
  description: z.string().nonoptional(),
  technologies: z.array(z.string()).nonoptional(),
  githubUrl: z.string().nonoptional(),
  deployUrl: z.string().optional(),
  imageUrl: z.string().optional(),
  freatured: z.boolean().optional(),
  order: z.number().optional(),
})

export const updateProjectSchema = ProjectSchema.partial()

export type createProject = z.infer<typeof ProjectSchema>
export type updateProject = z.infer<typeof updateProjectSchema>
