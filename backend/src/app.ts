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

/** Builds the app; each entry point passes its own adapter (Bun or Cloudflare). */
export const createApp = (config: ElysiaConfig<""> = {}) => new Elysia(config)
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
  .get("/health", () => ({ status: "ok" }));
