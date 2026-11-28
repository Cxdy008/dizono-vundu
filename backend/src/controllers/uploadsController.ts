import Elysia from "elysia";
import { IMAGE_TYPES, type ImageExtension, uploadBodySchema } from "@/models/uploads";
import { auth } from "@/plugins/auth";
import { uploadsService } from "@/services/uploadsService";

// Keys are never reused, so a stored image never changes and can be cached for good.
const IMMUTABLE = "public, max-age=31536000, immutable";

export const uploadsController = new Elysia({ prefix: "/uploads" })
  .use(auth)
  .post("/", async ({ body, set }) => {
    const upload = await uploadsService.upload(body.file);
    set.status = 201;
    return upload;
  }, { body: uploadBodySchema, auth: true, parse: "multipart/form-data" })
  .get("/*", async ({ params }) => {
    const key = params["*"];
    const object = await uploadsService.get(key);
    // The type comes from our own key, never from what was stored or uploaded.
    const extension = key.slice(key.lastIndexOf(".") + 1) as ImageExtension;
    const headers = new Headers({
      "content-type": IMAGE_TYPES[extension],
      "cache-control": IMMUTABLE,
      "x-content-type-options": "nosniff",
    });
    const length = object.headers.get("content-length");
    if (length) headers.set("content-length", length);
    const etag = object.headers.get("etag");
    if (etag) headers.set("etag", etag);
    // Streamed straight through from storage, never buffered in memory.
    return new Response(object.body, { headers });
  });
