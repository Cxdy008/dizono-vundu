import { Elysia } from "elysia";
import { BadGatewayError, ConflictError, NotFoundError, ServiceUnavailableError, TooManyRequestsError, UnauthorizedError, UnsupportedMediaTypeError } from "@/errors";

const PG_UNIQUE_VIOLATION = "23505";
const PG_FOREIGN_KEY_VIOLATION = "23503";

// Drizzle wraps driver errors in DrizzleQueryError, keeping the pg error as `cause`.
export const databaseErrorCode = (error: unknown): string | undefined => {
  for (let current = error, depth = 0; current && depth < 3; depth++) {
    if (typeof current !== "object") return undefined;
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string") return code;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
};

/**
 * Maps a thrown error to an HTTP response. Returns undefined for errors that
 * Elysia already handles well on its own (validation, unknown route, parse).
 */
export const toErrorResponse = (error: unknown, code: string | number) => {
  if (error instanceof NotFoundError) return { status: 404, body: { error: error.message } };
  if (error instanceof ConflictError) return { status: 409, body: { error: error.message } };
  if (error instanceof UnauthorizedError) return { status: 401, body: { error: error.message } };
  if (error instanceof UnsupportedMediaTypeError) return { status: 415, body: { error: error.message } };
  if (error instanceof ServiceUnavailableError) return { status: 503, body: { error: error.message } };
  if (error instanceof BadGatewayError) return { status: 502, body: { error: error.message } };
  if (error instanceof TooManyRequestsError) {
    return {
      status: 429,
      body: { error: error.message },
      headers: { "retry-after": String(error.retryAfterSeconds) },
    };
  }

  const dbCode = databaseErrorCode(error);
  if (dbCode === PG_UNIQUE_VIOLATION || dbCode === PG_FOREIGN_KEY_VIOLATION) {
    return { status: 409, body: { error: "The operation conflicts with existing data" } };
  }

  if (code === "VALIDATION" || code === "NOT_FOUND" || code === "PARSE") return undefined;

  return { status: 500, body: { error: "Internal server error" } };
};

export const errorHandler = new Elysia({ name: "error-handler" }).onError(
  { as: "global" },
  ({ error, code, set }) => {
    const response = toErrorResponse(error, code);
    if (!response) return;

    if (response.status === 500) console.error(error);
    set.status = response.status;
    if (response.headers) Object.assign(set.headers, response.headers);
    return response.body;
  },
);
