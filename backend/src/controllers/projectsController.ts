import { projectsService } from "@/services/projectsService";
import { ProjectSchema, updateProjectSchema } from "@/models/projects";
import Elysia from "elysia";
import z from "zod";

export const projectsController = new Elysia()
  .get("projects/", () => projectsService.list())
  .get(
    "projects/:id",
    async ({ params, set }) => {
      try {
        return await projectsService.get(params.id);
      } catch (error) {
        set.status = 404;
        return { err: (error as Error).message }
      }
    },
    { params: z.object({ id: z.string() }) }
  )
  .post(
    "projects/",
    ({ body }) => projectsService.create(body),
    { body: ProjectSchema }
  )
  .patch(
    "projects/:id",
    async ({ params, body, set }) => {
      try {
        return await projectsService.update(params.id, body);
      } catch (error) {
        set.status = 404;
        return { err: (error as Error).message }
      }
    },
    { params: z.object({ id: z.string() }), body: updateProjectSchema }
  )
  .delete(
    "projects/:id",
    async ({ params, set }) => {
      try {
        await projectsService.delete(params.id);
      } catch (error) {
        set.status = 404;
        return { err: (error as Error).message };
      }
    },
    { params: z.object({ id: z.string() }) }
  );
