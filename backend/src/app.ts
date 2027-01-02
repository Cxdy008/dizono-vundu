import { Elysia, type ElysiaConfig } from "elysia";
import { cors } from "@elysia/cors";
import { openapi } from "@elysia/openapi";
import { env } from "./env";
import { errorHandler } from "./plugins/errorHandler";
import { authController } from "./controllers/authController";
import { projectsController } from "./controllers/projectsController";
import { categoriesController } from "./controllers/categoriesController";
import { postsController } from "./controllers/postsController";
import { tagsController } from "./controllers/tagsController";
import { uploadsController } from "./controllers/uploadsController";
import { translateController } from "./controllers/translateController";

export const API_PREFIX = "/api";

/**
 * Builds the app; each entry point passes its own adapter (Bun or Cloudflare).
 * Every route lives under /api so the same origin can serve the frontend.
 */
export const createApp = (config: Omit<ElysiaConfig<typeof API_PREFIX>, "prefix"> = {}) =>
  new Elysia({ ...config, prefix: API_PREFIX })
  .use(errorHandler)
  .use(cors({
    origin: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["content-type"],
    exposeHeaders: [],
  }))
  .use(openapi({ enabled: env.NODE_ENV !== "production" }))
  .use(authController)
  .use(projectsController)
  .use(categoriesController)
  .use(postsController)
  .use(tagsController)
  .use(uploadsController)
  .use(translateController)
  .get("/health", () => ({ status: "ok" }));
