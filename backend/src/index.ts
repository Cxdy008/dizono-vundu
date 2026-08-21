import { Elysia } from "elysia";
import { openapi } from "@elysia/openapi";
import { projectsController } from "./controllers/projectsController";

const app = new Elysia()
  .use(openapi())
  .use(projectsController)
  .get("/health", () => "Hello Elysia")
  .listen(3000);

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
);
