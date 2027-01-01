import { db } from "@/db/client"
import { asc, desc, eq, getTableColumns } from "drizzle-orm"
import { projects } from "@/db/schema"
import type { createProject, ListProjectsQuery, updateProject } from "@/models/projects"

// Lists leave out the long write-up: only the detail page shows it.
const { content: _content, ...listColumns } = getTableColumns(projects)

export const projectsRepository = {
  // Featured first, then by manual `order` (unset last), then newest.
  findAll: ({ featured }: ListProjectsQuery = {}) => db.select(listColumns).from(projects)
    .where(featured === undefined ? undefined : eq(projects.featured, featured))
    .orderBy(desc(projects.featured), asc(projects.order), desc(projects.createdAt)),
  findById: (id: string) => db.query.projects.findFirst({
    where: (projects, { eq }) => eq(projects.id, id),
  }),
  findBySlug: (slug: string) => db.query.projects.findFirst({
    where: (projects, { eq }) => eq(projects.slug, slug),
  }),
  create: (project: createProject) =>
    db.insert(projects).values(project).returning(),
  update: (id: string, project: updateProject) =>
    db.update(projects).set(project).where(eq(projects.id, id)).returning(),
  delete: (id: string) =>
    db.delete(projects).where(eq(projects.id, id)).returning(),
}
