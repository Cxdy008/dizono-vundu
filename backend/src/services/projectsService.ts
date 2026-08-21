import { projectsRepository } from "@/repositories/projectsRepository";
import type { createProject, updateProject } from "@/models/projects";

export const projectsService = {
  list: () => projectsRepository.findAll(),

  get: async (id: string) => {
    const project = await projectsRepository.findById(id);
    if (!project) throw new Error("Project not found");
    return project;
  },

  create: async (project: createProject) => {
    const existing = await projectsRepository.findBySlug(project.slug)
    if (existing.length > 0) throw new Error("Project already exists")

    const created = await projectsRepository.create(project);
    return created;
  },

  update: async (id: string, project: updateProject) => {
    const post = await projectsRepository.findById(id);
    if (!post) throw new Error("Project not found");
    return projectsRepository.update(id, project);
  },

  delete: async (id: string) => {
    const project = await projectsRepository.findById(id);
    if (!project) throw new Error("Project not found");
    return projectsRepository.delete(id);
  },
}
