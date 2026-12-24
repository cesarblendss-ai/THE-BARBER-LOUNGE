/** Typed Owner OS domain errors — API maps to HTTP status, UI shows honest messages. */
export type OwnerOsErrorCode =
  | "not_found"
  | "forbidden"
  | "validation"
  | "conflict"
  | "expired"
  | "not_connected"
  | "insufficient_evidence";

export class OwnerOsError extends Error {
  readonly code: OwnerOsErrorCode;
  readonly httpStatus: number;

  constructor(code: OwnerOsErrorCode, message: string) {
    super(message);
    this.name = "OwnerOsError";
    this.code = code;
    this.httpStatus =
      code === "not_found"
        ? 404
        : code === "forbidden"
          ? 403
          : code === "conflict"
            ? 409
            : code === "expired"
              ? 410
              : code === "not_connected"
                ? 503
                : 400;
  }
}

export function isOwnerOsError(err: unknown): err is OwnerOsError {
  return err instanceof OwnerOsError;
}
