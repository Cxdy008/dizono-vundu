import { categoriesService } from "@/services/categoriesService";
import { categorySchema, updateCategorySchema } from "@/models/categories";
import Elysia from "elysia";
import z from "zod";
import { errorResponse } from "./http";

export const categoriesController = new Elysia()
  .get("/categories", () => categoriesService.list())
  .get(
    "/categories/:id",
    async ({ params, set }) => {
      try {
        return await categoriesService.get(params.id);
      } catch (error) {
        return errorResponse(error, set);
      }
    },
    { params: z.object({ id: z.uuid() })}
  )
  .post(
    "/categories",
    async ({ body, set }) => {
      try {
        const [category] = await categoriesService.create(body);
        set.status = 201;
        return category;
      } catch (error) {
        return errorResponse(error, set);
      }
    },
    { body: categorySchema }
  )
  .patch(
    "/categories/:id",
    async ({ params, body, set }) => {
      try {
        const [category] = await categoriesService.update(params.id, body);
        return category;
      } catch (error) {
        return errorResponse(error, set);
      }
    },
    { params: z.object({ id: z.uuid()}), body: updateCategorySchema }
  )
  .delete(
    "/categories/:id",
    async ({ params, set }) => {
      try {
        const [category] = await categoriesService.delete(params.id);
        return category;
      } catch (error) {
        return errorResponse(error, set);
      }
    },
    { params: z.object({ id: z.uuid() }) }
  )
