import Elysia from "elysia";
import z from "zod";
import { tagSchema, updateTagSchema } from "@/models/tags";
import { auth } from "@/plugins/auth";
import { tagsService } from "@/services/tagsService";

const idParams = z.object({ id: z.uuid() });

export const tagsController = new Elysia()
  .use(auth)
  .get("/tags", () => tagsService.list())
  .get("/tags/slug/:slug", ({ params }) => tagsService.getBySlug(params.slug), {
    params: z.object({ slug: z.string().min(1) }),
  })
  .get("/tags/:id", ({ params }) => tagsService.get(params.id), { params: idParams })
  .post("/tags", async ({ body, set }) => {
    const tag = await tagsService.create(body);
    set.status = 201;
    return tag;
  }, { body: tagSchema, auth: true })
  .patch("/tags/:id", ({ params, body }) => tagsService.update(params.id, body), {
    params: idParams,
    body: updateTagSchema,
    auth: true,
  })
  .delete("/tags/:id", ({ params }) => tagsService.delete(params.id), { params: idParams, auth: true });
