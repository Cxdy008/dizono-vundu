import { projectsService } from "@/services/projectsService";
import { projectSchema, updateProjectSchema } from "@/models/projects";
import Elysia from "elysia";
import z from "zod";
import { errorResponse } from "./http";

export const projectsController = new Elysia()
  .get("/projects", () => projectsService.list())
  .get(
    "/projects/:id",
    async ({ params, set }) => {
      try {
        return await projectsService.get(params.id);
      } catch (error) {
        return errorResponse(error, set);
      }
    },
    { params: z.object({ id: z.uuid() }) }
  )
  .post(
    "/projects",
    async ({ body, set }) => {
      try {
        const [project] = await projectsService.create(body);
        set.status = 201;
        return project;
      } catch (error) {
        return errorResponse(error, set);
      }
    },
    { body: projectSchema }
  )
  .patch(
    "/projects/:id",
    async ({ params, body, set }) => {
      try {
        const [project] = await projectsService.update(params.id, body);
        return project;
      } catch (error) {
        return errorResponse(error, set);
      }
    },
    { params: z.object({ id: z.uuid() }), body: updateProjectSchema }
  )
  .delete(
    "/projects/:id",
    async ({ params, set }) => {
      try {
        const [project] = await projectsService.delete(params.id);
        return project;
      } catch (error) {
        return errorResponse(error, set);
      }
    },
    { params: z.object({ id: z.uuid() }) }
  );
