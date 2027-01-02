import { z } from "zod";
import { langSchema } from "./lang";

const text = z.string().max(100_000);

/** `POST /api/translate`: the editor's fields as they are now (saved or not). */
export const translateSchema = z.object({
  from: langSchema,
  to: langSchema,
  fields: z.object({ title: text.optional(), summary: text.optional(), description: text.optional(), content: text.optional() })
    .refine((fields) => Object.values(fields).some((value) => value?.trim()), "Nothing to translate"),
}).refine(({ from, to }) => from !== to, { message: "from and to must differ", path: ["to"] });

export type TranslateInput = z.infer<typeof translateSchema>;
