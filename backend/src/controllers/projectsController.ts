import Elysia from "elysia";
import z from "zod";
import { langQuerySchema, langSchema } from "@/models/lang";
import { listProjectsQuerySchema, projectSchema, projectTranslationSchema, updateProjectSchema } from "@/models/projects";
import { auth } from "@/plugins/auth";
import { projectsService } from "@/services/projectsService";

const idParams = z.object({ id: z.uuid() });
const translationParams = z.object({ id: z.uuid(), lang: langSchema });

export const projectsController = new Elysia()
  .use(auth)
  .get("/projects", ({ query, userId }) => projectsService.list(query, { isSession: !!userId }), { query: listProjectsQuerySchema, optionalAuth: true })
  .get("/projects/slug/:slug", ({ params, query }) => projectsService.getBySlug(params.slug, query.lang), {
    params: z.object({ slug: z.string().min(1) }),
    query: langQuerySchema,
  })
  .get("/projects/:id", ({ params, query }) => projectsService.get(params.id, query.lang), { params: idParams, query: langQuerySchema })
  .get("/projects/:id/translations", ({ params }) => projectsService.translations(params.id), { params: idParams, auth: true })
  .put("/projects/:id/translations/:lang", ({ params, body }) => projectsService.putTranslation(params.id, params.lang, body), {
    params: translationParams,
    body: projectTranslationSchema,
    auth: true,
  })
  .delete("/projects/:id/translations/:lang", ({ params }) => projectsService.deleteTranslation(params.id, params.lang), {
    params: translationParams,
    auth: true,
  })
  .post("/projects", async ({ body, set }) => {
    const project = await projectsService.create(body);
    set.status = 201;
    return project;
  }, { body: projectSchema, auth: true })
  .patch("/projects/:id", ({ params, body }) => projectsService.update(params.id, body), {
    params: idParams,
    body: updateProjectSchema,
    auth: true,
  })
  .delete("/projects/:id", ({ params }) => projectsService.delete(params.id), { params: idParams, auth: true });
