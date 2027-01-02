import Elysia from "elysia";
import { translator } from "@/lib/translator";
import { translateSchema } from "@/models/translate";
import { auth } from "@/plugins/auth";

/** Draft translations for the admin editor. Returns the fields translated; saves nothing. */
export const translateController = new Elysia()
  .use(auth)
  .post("/translate", ({ body }) => {
    const fields = Object.fromEntries(Object.entries(body.fields).filter(([, value]) => value !== undefined)) as Record<string, string>;
    return translator.translate(body.from, body.to, fields);
  }, { body: translateSchema, auth: true });
