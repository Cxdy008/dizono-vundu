import { categoriesService } from "@/services/categoriesService";
import { categorySchema, updateCategorySchema } from "@/models/categories";
import Elysia from "elysia";
import z from "zod";

export const categoriesController = new Elysia()
  .get("categories/", () => categoriesService.list())
  .get(
    "categories/:id",
    async ({ params, set }) => {
      try {
        return await categoriesService.get(params.id);
      } catch (error) {
        set.status = 404;
        return { err: (error as Error).message };
      }
    },
    { params: z.object({ id: z.string() })}
  )
  .post(
    "categories/",
    ({ body }) => categoriesService.create(body),
    { body: categorySchema }
  )
  .patch(
    "categories/:id",
    async ({ params, body, set }) => {
      try {
        return await categoriesService.update(params.id, body);
      } catch (error) {
        set.status = 404;
        return { err: (error as Error).message };
      }
    },
    { params: z.object({ id: z.string()}), body: updateCategorySchema }
  )
  .delete(
    "categories/:id",
    async ({ params, set }) => {
      try {
        return await categoriesService.delete(params.id);
      } catch (error) {
        set.status = 404;
        return { err: (error as Error).message };
      }
    },
    { params: z.object({ id: z.string() }) }
  )
