export type ErrorCode =
  | "VALIDATION_ERROR" | "AUTH_REQUIRED" | "FORBIDDEN" | "EVENT_NOT_FOUND"
  | "EVENT_NOT_ACTIVE" | "EVENT_TIME_INVALID" | "LOCATION_INVALID" | "COMMENT_NOT_FOUND"
  | "USER_NOT_FOUND" | "USERNAME_TAKEN" | "EMAIL_TAKEN"
  | "CANNOT_FOLLOW_SELF" | "FILE_TOO_LARGE" | "FILE_TYPE_UNSUPPORTED"
  | "RATE_LIMITED" | "INTERNAL_ERROR";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
  }
}
