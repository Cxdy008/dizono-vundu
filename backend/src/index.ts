// Bun entry point (local development and the Docker image).
import { createApp } from "./app";
import { env } from "./env";

const app = createApp().listen(env.PORT);

console.log(`🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`);
