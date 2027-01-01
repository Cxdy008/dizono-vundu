import { z } from "zod";

/** Languages the site is written in. A post or project has one original language and, optionally, translations. */
export const LANGS = ["en", "pt"] as const;
export const langSchema = z.enum(LANGS);
export type Lang = z.infer<typeof langSchema>;

/** `?lang=` on public reads: serve that translation when it exists, else the original. */
export const langQuerySchema = z.object({ lang: langSchema.optional() });
