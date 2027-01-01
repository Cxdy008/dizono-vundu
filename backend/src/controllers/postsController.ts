import Elysia from "elysia";
import z from "zod";
import { langQuerySchema, langSchema } from "@/models/lang";
import { listPostsQuerySchema, postSchema, postTranslationSchema, updatePostSchema } from "@/models/posts";
import { auth } from "@/plugins/auth";
import { postTagsService } from "@/services/postTagsService";
import { postsService } from "@/services/postsService";

const idParams = z.object({ id: z.uuid() });
const translationParams = z.object({ id: z.uuid(), lang: langSchema });

export const postsController = new Elysia()
  .use(auth)
  // Public reads: drafts are only visible to an authenticated session. The list also needs
  // `?drafts=true`, so the public site shows the owner exactly what any visitor sees.
  .get("/posts", ({ query, userId }) => postsService.list(query, { includeDrafts: !!userId && query.drafts === true }), {
    query: listPostsQuerySchema,
    optionalAuth: true,
  })
  .get("/posts/slug/:slug", ({ params, query, userId }) => postsService.getBySlug(params.slug, { includeDrafts: !!userId }, query.lang), {
    params: z.object({ slug: z.string().min(1) }),
    query: langQuerySchema,
    optionalAuth: true,
  })
  .get("/posts/:id", ({ params, query, userId }) => postsService.get(params.id, { includeDrafts: !!userId }, query.lang), {
    params: idParams,
    query: langQuerySchema,
    optionalAuth: true,
  })
  .get("/posts/:id/adjacent", ({ params, query }) => postsService.adjacent(params.id, query.lang), { params: idParams, query: langQuerySchema })
  .get("/posts/:id/translations", ({ params }) => postsService.translations(params.id), { params: idParams, auth: true })
  .put("/posts/:id/translations/:lang", ({ params, body }) => postsService.putTranslation(params.id, params.lang, body), {
    params: translationParams,
    body: postTranslationSchema,
    auth: true,
  })
  .delete("/posts/:id/translations/:lang", ({ params }) => postsService.deleteTranslation(params.id, params.lang), {
    params: translationParams,
    auth: true,
  })
  .get("/posts/:id/tags", ({ params, userId }) => postTagsService.list(params.id, { includeDrafts: !!userId }), {
    params: idParams,
    optionalAuth: true,
  })
  .post("/posts", async ({ body, set }) => {
    const post = await postsService.create(body);
    set.status = 201;
    return post;
  }, { body: postSchema, auth: true })
  .patch("/posts/:id", ({ params, body }) => postsService.update(params.id, body), {
    params: idParams,
    body: updatePostSchema,
    auth: true,
  })
  .delete("/posts/:id", ({ params }) => postsService.delete(params.id), { params: idParams, auth: true })
  .post("/posts/:id/tags", async ({ params, body, set }) => {
    const postTag = await postTagsService.create(params.id, body.tagId);
    set.status = 201;
    return postTag;
  }, { params: idParams, body: z.object({ tagId: z.uuid() }), auth: true })
  .delete("/posts/:id/tags/:tagId", ({ params }) => postTagsService.delete(params.id, params.tagId), {
    params: idParams.extend({ tagId: z.uuid() }),
    auth: true,
  });
