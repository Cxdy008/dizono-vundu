import { z } from "zod";
import { env } from "@/env";
import { BadGatewayError, ServiceUnavailableError } from "@/errors";
import type { Lang } from "@/models/lang";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const TIMEOUT_MS = 90_000; // a long post takes a while; waiting on the network costs no Worker CPU
const NAMES: Record<Lang, string> = { en: "English", pt: "European Portuguese (pt-PT)" };

const instructions = (from: Lang, to: Lang) => `You translate a blog's content from ${NAMES[from]} to ${NAMES[to]}.
You receive a JSON object whose values are the fields to translate. Reply with only a JSON object with exactly the same keys, each value translated.
Rules:
- Keep Markdown structure exactly: headings, lists, links, images, tables, emphasis, line breaks.
- Never translate code: leave fenced code blocks, inline code, URLs, file paths, commands and identifiers unchanged.
- Keep product and technology names as they are (Cloudflare Workers, PostgreSQL, Drizzle…).
- Keep the author's tone: direct, first person, technical. Do not add or remove content.`;

const completionSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
});

/** The model's JSON, tolerating a ```json fence around it. */
const parseJsonObject = (text: string): unknown => {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(trimmed);
};

/**
 * Asks OpenRouter for a draft translation of some text fields. Nothing is saved:
 * the admin shows the draft for review. Empty fields are passed through unchanged.
 */
export const translator = {
  async translate<K extends string>(from: Lang, to: Lang, fields: Record<K, string>): Promise<Record<K, string>> {
    const { OPENROUTER_API_KEY, OPENROUTER_MODEL } = env;
    if (!OPENROUTER_API_KEY || !OPENROUTER_MODEL) throw new ServiceUnavailableError("Automatic translation is not configured");

    const keys = (Object.keys(fields) as K[]).filter((key) => fields[key].trim() !== "");
    if (!keys.length) return fields;
    const source = Object.fromEntries(keys.map((key) => [key, fields[key]]));

    let response: Response;
    try {
      response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { authorization: `Bearer ${OPENROUTER_API_KEY}`, "content-type": "application/json", "x-title": "Blog admin" },
        body: JSON.stringify({
          model: OPENROUTER_MODEL,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: instructions(from, to) },
            { role: "user", content: JSON.stringify(source) },
          ],
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new BadGatewayError("The translation service did not answer in time");
    }
    if (!response.ok) throw new BadGatewayError(`The translation service failed (${response.status})`);

    const completion = completionSchema.safeParse(await response.json().catch(() => null));
    if (!completion.success) throw new BadGatewayError("The translation service answered something unexpected");
    let translated: unknown;
    try {
      translated = parseJsonObject(completion.data.choices[0].message.content);
    } catch {
      throw new BadGatewayError("The translation wasn't valid JSON");
    }
    const shape = z.object(Object.fromEntries(keys.map((key) => [key, z.string().min(1)])) as Record<K, z.ZodString>);
    const checked = shape.safeParse(translated);
    if (!checked.success) throw new BadGatewayError("The translation left out some fields");
    return { ...fields, ...checked.data };
  },
};
