import Elysia from "elysia";
import z from "zod";
import { tagSchema, updateTagSchema } from "@/models/tags";
import { tagsService } from "@/services/tagsService";
import { errorResponse } from "./http";

export const tagsController = new Elysia()
  .get("/tags", () => tagsService.list())
  .get("/tags/:id", async ({ params, set }) => {
    try {
      return await tagsService.get(params.id);
    } catch (error) {
      return errorResponse(error, set);
    }
  }, { params: z.object({ id: z.uuid() }) })
  .post("/tags", async ({ body, set }) => {
    try {
      const [tag] = await tagsService.create(body);
      set.status = 201;
      return tag;
    } catch (error) {
      return errorResponse(error, set);
    }
  }, { body: tagSchema })
  .patch("/tags/:id", async ({ params, body, set }) => {
    try {
      const [tag] = await tagsService.update(params.id, body);
      return tag;
    } catch (error) {
      return errorResponse(error, set);
    }
  }, { params: z.object({ id: z.uuid() }), body: updateTagSchema })
  .delete("/tags/:id", async ({ params, set }) => {
    try {
      const [tag] = await tagsService.delete(params.id);
      return tag;
    } catch (error) {
      return errorResponse(error, set);
    }
  }, { params: z.object({ id: z.uuid() }) });
