import { describe, expect, test } from "bun:test";
import { ConflictError, NotFoundError, TooManyRequestsError, UnauthorizedError } from "@/errors";
import { toErrorResponse } from "@/plugins/errorHandler";

describe("toErrorResponse", () => {
  test("maps domain errors to their status", () => {
    expect(toErrorResponse(new NotFoundError("x"), "UNKNOWN")?.status).toBe(404);
    expect(toErrorResponse(new ConflictError("x"), "UNKNOWN")?.status).toBe(409);
    expect(toErrorResponse(new UnauthorizedError("x"), "UNKNOWN")?.status).toBe(401);
  });

  test("429 carries retry-after", () => {
    expect(toErrorResponse(new TooManyRequestsError("x", 42), "UNKNOWN")).toEqual({
      status: 429,
      body: { error: "x" },
      headers: { "retry-after": "42" },
    });
  });

  test("maps unique and foreign key violations to 409, including when wrapped by drizzle", () => {
    expect(toErrorResponse({ code: "23505" }, "UNKNOWN")?.status).toBe(409);
    const wrapped = Object.assign(new Error("Failed query"), { cause: { code: "23503" } });
    expect(toErrorResponse(wrapped, "UNKNOWN")?.status).toBe(409);
  });

  test("leaves validation and routing errors to Elysia", () => {
    expect(toErrorResponse(new Error("x"), "VALIDATION")).toBeUndefined();
    expect(toErrorResponse(new Error("x"), "NOT_FOUND")).toBeUndefined();
  });

  test("hides unexpected errors behind a generic 500", () => {
    expect(toErrorResponse(new Error("secret detail"), "UNKNOWN")).toEqual({
      status: 500,
      body: { error: "Internal server error" },
    });
  });
});
