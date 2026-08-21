import { ConflictError, NotFoundError } from "@/errors";

export const errorResponse = (error: unknown, set: { status?: number | string }) => {
  const databaseCode = typeof error === "object" && error !== null && "code" in error
    ? (error as { code?: unknown }).code
    : undefined;

  if (error instanceof NotFoundError) {
    set.status = 404;
    return { error: error.message };
  }

  if (error instanceof ConflictError) {
    set.status = 409;
    return { error: error.message };
  }

  if (databaseCode === "23505" || databaseCode === "23503") {
    set.status = 409;
    return { error: "The operation conflicts with existing data" };
  }

  set.status = 500;
  return { error: "Internal server error" };
};
