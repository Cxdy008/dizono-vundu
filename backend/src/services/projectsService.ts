import { projectsRepository } from "@/repositories/projectsRepository";
import type { createProject, updateProject } from "@/models/projects";
import { ConflictError, NotFoundError } from "@/errors";

export const projectsService = {
  list: () => projectsRepository.findAll(),

  get: async (id: string) => {
    const project = await projectsRepository.findById(id);
    if (!project) throw new NotFoundError("Project not found");
    return project;
  },

  create: async (project: createProject) => {
    const existing = await projectsRepository.findBySlug(project.slug)
    if (existing) throw new ConflictError("Project slug already exists")

    const created = await projectsRepository.create(project);
    return created;
  },

  update: async (id: string, project: updateProject) => {
    const existing = await projectsRepository.findById(id);
    if (!existing) throw new NotFoundError("Project not found");
    if (project.slug && project.slug !== existing.slug) {
      const projectWithSlug = await projectsRepository.findBySlug(project.slug);
      if (projectWithSlug && projectWithSlug.id !== id) {
        throw new ConflictError("Project slug already exists");
      }
    }
    return projectsRepository.update(id, project);
  },

  delete: async (id: string) => {
    const project = await projectsRepository.findById(id);
    if (!project) throw new NotFoundError("Project not found");
    return projectsRepository.delete(id);
  },
}
