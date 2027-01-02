import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { env } from "@/env";
import { BadGatewayError, ServiceUnavailableError } from "@/errors";
import { translator } from "@/lib/translator";

const answer = (content: string, status = 200) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status, headers: { "content-type": "application/json" } });

const configure = (on: boolean) => Object.assign(env, on
  ? { OPENROUTER_API_KEY: "test-key", OPENROUTER_MODEL: "provider/model" }
  : { OPENROUTER_API_KEY: undefined, OPENROUTER_MODEL: undefined });

afterEach(() => configure(false));

describe("translator", () => {
  test("503 when OpenRouter isn't configured", async () => {
    await expect(translator.translate("en", "pt", { title: "Hi" })).rejects.toBeInstanceOf(ServiceUnavailableError);
  });

  test("sends only non-empty fields and returns them translated", async () => {
    configure(true);
    const fetchSpy = spyOn(globalThis, "fetch").mockResolvedValue(answer('```json\n{"title":"Olá","content":"# Título\\n\\n`code`"}\n```'));
    const result = await translator.translate("en", "pt", { title: "Hi", summary: "  ", content: "# Title\n\n`code`" });
    expect(result).toEqual({ title: "Olá", summary: "  ", content: "# Título\n\n`code`" });
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer test-key");
    const body = JSON.parse(init.body as string);
    expect(body.model).toBe("provider/model");
    expect(JSON.parse(body.messages[1].content)).toEqual({ title: "Hi", content: "# Title\n\n`code`" });
    fetchSpy.mockRestore();
  });

  test("502 when the provider fails, answers garbage, or drops a field", async () => {
    configure(true);
    const fetchSpy = spyOn(globalThis, "fetch");
    for (const response of [answer("", 500), answer("not json"), answer('{"title":"Olá"}')]) {
      fetchSpy.mockResolvedValueOnce(response);
      await expect(translator.translate("en", "pt", { title: "Hi", content: "Body" })).rejects.toBeInstanceOf(BadGatewayError);
    }
    fetchSpy.mockRejectedValueOnce(new DOMException("timeout", "TimeoutError"));
    await expect(translator.translate("en", "pt", { title: "Hi" })).rejects.toBeInstanceOf(BadGatewayError);
    fetchSpy.mockRestore();
  });
});
