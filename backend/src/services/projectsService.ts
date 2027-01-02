import { projectsRepository } from "@/repositories/projectsRepository";
import type { createProject, ListProjectsQuery, ProjectTranslationInput, updateProject } from "@/models/projects";
import type { Lang } from "@/models/lang";
import { translationsRepository } from "@/repositories/translationsRepository";
import { localizeProject, localizeProjects, withTranslationLangs } from "./localize";
import { ConflictError, NotFoundError } from "@/errors";
import { hasChanges } from "@/lib/hasChanges";

const notFound = () => new NotFoundError("Project not found");

export const projectsService = {
  /** A session asking for `admin` gets the originals with their `translations`; everyone else a localized list. */
  list: async ({ lang, admin, ...query }: ListProjectsQuery, { isSession }: { isSession: boolean } = { isSession: false }) => {
    const items = await projectsRepository.findAll(query);
    return isSession && admin ? withTranslationLangs(items, "projects") : localizeProjects(items, lang);
  },

  get: async (id: string, lang?: Lang) => {
    const project = await projectsRepository.findById(id);
    if (!project) throw notFound();
    return localizeProject(project, lang);
  },

  getBySlug: async (slug: string, lang?: Lang) => {
    const project = await projectsRepository.findBySlug(slug);
    if (!project) throw notFound();
    return localizeProject(project, lang);
  },

  translations: async (id: string) => {
    if (!await projectsRepository.findById(id)) throw notFound();
    return translationsRepository.listForProject(id);
  },

  putTranslation: async (id: string, lang: Lang, input: ProjectTranslationInput) => {
    const project = await projectsRepository.findById(id);
    if (!project) throw notFound();
    if (project.lang === lang) throw new ConflictError(`The project is already written in ${lang}`);
    const [row] = await translationsRepository.upsertProject({ projectId: id, lang, ...input });
    return row;
  },

  deleteTranslation: async (id: string, lang: Lang) => {
    const [row] = await translationsRepository.deleteProject(id, lang);
    if (!row) throw new NotFoundError("Translation not found");
    return row;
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
    if (project.lang && project.lang !== existing.lang && await translationsRepository.findProject(id, project.lang)) {
      throw new ConflictError(`A ${project.lang} translation exists; delete it before making ${project.lang} the original`);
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
