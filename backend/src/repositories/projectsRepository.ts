import { db } from "@/db/client"
import { eq } from "drizzle-orm"
import { projects } from "@/db/schema"
import { createProject, updateProject } from "@/models/projects"

export const projectsRepository = {
  findAll: () => db.select().from(projects),
  findById: (id: string) => db.select().from(projects).where(eq(projects.id, id)),
  findBySlug: (slug: string) => db.select().from(projects).where(eq(projects.slug, slug)),
  create: (project: createProject) =>
    db.insert(projects).values(project).returning(),
  update: (id: string, project: updateProject) =>
    db.update(projects).set(project).where(eq(projects.id, id)).returning(),
  delete: (id: string) =>
    db.delete(projects).where(eq(projects.id, id)),
}
