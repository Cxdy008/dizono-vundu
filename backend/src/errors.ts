export class NotFoundError extends Error {}

export class ConflictError extends Error {}

export class UnauthorizedError extends Error {}

export class UnsupportedMediaTypeError extends Error {}

/** A feature that depends on configuration that isn't there (503). */
export class ServiceUnavailableError extends Error {}

/** An upstream service failed or answered something unusable (502). */
export class BadGatewayError extends Error {}

export class TooManyRequestsError extends Error {
  constructor(message: string, readonly retryAfterSeconds: number) {
    super(message);
  }
}
