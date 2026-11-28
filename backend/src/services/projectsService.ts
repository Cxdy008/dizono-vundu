import { projectsRepository } from "@/repositories/projectsRepository";
import type { createProject, ListProjectsQuery, updateProject } from "@/models/projects";
import { ConflictError, NotFoundError } from "@/errors";
import { hasChanges } from "@/lib/hasChanges";

const notFound = () => new NotFoundError("Project not found");

export const projectsService = {
  list: (query: ListProjectsQuery) => projectsRepository.findAll(query),

  get: async (id: string) => {
    const project = await projectsRepository.findById(id);
    if (!project) throw notFound();
    return project;
  },

  getBySlug: async (slug: string) => {
    const project = await projectsRepository.findBySlug(slug);
    if (!project) throw notFound();
    return project;
  },

  create: async (project: createProject) => {
    const existing = await projectsRepository.findBySlug(project.slug)
    if (existing) throw new ConflictError("Project slug already exists")

    const [created] = await projectsRepository.create(project);
    return created;
  },

  update: async (id: string, project: updateProject) => {
    const existing = await projectsRepository.findById(id);
    if (!existing) throw notFound();
    if (project.slug && project.slug !== existing.slug) {
      const projectWithSlug = await projectsRepository.findBySlug(project.slug);
      if (projectWithSlug && projectWithSlug.id !== id) {
        throw new ConflictError("Project slug already exists");
      }
    }
    if (!hasChanges(project)) return existing;
    const [updated] = await projectsRepository.update(id, project);
    return updated;
  },

  delete: async (id: string) => {
    const project = await projectsRepository.findById(id);
    if (!project) throw notFound();
    const [deleted] = await projectsRepository.delete(id);
    return deleted;
  },
}
