import Elysia from "elysia";
import z from "zod";
import { listProjectsQuerySchema, projectSchema, updateProjectSchema } from "@/models/projects";
import { auth } from "@/plugins/auth";
import { projectsService } from "@/services/projectsService";

const idParams = z.object({ id: z.uuid() });

export const projectsController = new Elysia()
  .use(auth)
  .get("/projects", ({ query }) => projectsService.list(query), { query: listProjectsQuerySchema })
  .get("/projects/slug/:slug", ({ params }) => projectsService.getBySlug(params.slug), {
    params: z.object({ slug: z.string().min(1) }),
  })
  .get("/projects/:id", ({ params }) => projectsService.get(params.id), { params: idParams })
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
