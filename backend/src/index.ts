import { Elysia } from "elysia";
import { openapi } from "@elysia/openapi";
import { projectsController } from "./controllers/projectsController";
import { categoriesController } from "./controllers/categoriesController";
import { postsController } from "./controllers/postsController";
import { tagsController } from "./controllers/tagsController";

const app = new Elysia()
  .use(openapi())
  .use(projectsController)
  .use(categoriesController)
  .use(postsController)
  .use(tagsController)
  .get("/health", () => "Hello Elysia")
  .listen(3000);

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
);
