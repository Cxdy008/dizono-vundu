import Elysia from "elysia";
import z from "zod";
import { postSchema, updatePostSchema } from "@/models/posts";
import { postTagsService } from "@/services/postTagsService";
import { postsService } from "@/services/postsService";
import { errorResponse } from "./http";

const postIdParams = z.object({ postId: z.uuid() });

export const postsController = new Elysia()
  .get("/posts", () => postsService.list())
  .get("/posts/:id", async ({ params, set }) => {
    try {
      return await postsService.get(params.id);
    } catch (error) {
      return errorResponse(error, set);
    }
  }, { params: z.object({ id: z.uuid() }) })
  .post("/posts", async ({ body, set }) => {
    try {
      const post = await postsService.create(body);
      set.status = 201;
      return post;
    } catch (error) {
      return errorResponse(error, set);
    }
  }, { body: postSchema })
  .patch("/posts/:id", async ({ params, body, set }) => {
    try {
      return await postsService.update(params.id, body);
    } catch (error) {
      return errorResponse(error, set);
    }
  }, { params: z.object({ id: z.uuid() }), body: updatePostSchema })
  .delete("/posts/:id", async ({ params, set }) => {
    try {
      const [post] = await postsService.delete(params.id);
      return post;
    } catch (error) {
      return errorResponse(error, set);
    }
  }, { params: z.object({ id: z.uuid() }) })
  .get("/posts/:postId/tags", async ({ params, set }) => {
    try {
      return await postTagsService.list(params.postId);
    } catch (error) {
      return errorResponse(error, set);
    }
  }, { params: postIdParams })
  .post("/posts/:postId/tags", async ({ params, body, set }) => {
    try {
      const [postTag] = await postTagsService.create(params.postId, body.tagId);
      set.status = 201;
      return postTag;
    } catch (error) {
      return errorResponse(error, set);
    }
  }, { params: postIdParams, body: z.object({ tagId: z.uuid() }) })
  .delete("/posts/:postId/tags/:tagId", async ({ params, set }) => {
    try {
      return await postTagsService.delete(params.postId, params.tagId);
    } catch (error) {
      return errorResponse(error, set);
    }
  }, { params: postIdParams.extend({ tagId: z.uuid() }) });
