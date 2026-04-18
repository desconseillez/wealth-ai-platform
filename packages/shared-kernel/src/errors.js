export class AppError extends Error {
  constructor(message, { code = "app_error", statusCode = 400, details = null } = {}) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function isAppError(error) {
  return error instanceof AppError;
}
