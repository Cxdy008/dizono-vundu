import Elysia from "elysia";
import z from "zod";
import { categorySchema, updateCategorySchema } from "@/models/categories";
import { auth } from "@/plugins/auth";
import { categoriesService } from "@/services/categoriesService";

const idParams = z.object({ id: z.uuid() });

export const categoriesController = new Elysia()
  .use(auth)
  .get("/categories", () => categoriesService.list())
  .get("/categories/slug/:slug", ({ params }) => categoriesService.getBySlug(params.slug), {
    params: z.object({ slug: z.string().min(1) }),
  })
  .get("/categories/:id", ({ params }) => categoriesService.get(params.id), { params: idParams })
  .post("/categories", async ({ body, set }) => {
    const category = await categoriesService.create(body);
    set.status = 201;
    return category;
  }, { body: categorySchema, auth: true })
  .patch("/categories/:id", ({ params, body }) => categoriesService.update(params.id, body), {
    params: idParams,
    body: updateCategorySchema,
    auth: true,
  })
  .delete("/categories/:id", ({ params }) => categoriesService.delete(params.id), { params: idParams, auth: true });
