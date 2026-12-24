export class AppError extends Error {
  constructor(statusCode, code, messageKey, fieldErrors, retryAfterSeconds) {
    super(messageKey);
    this.statusCode = statusCode;
    this.code = code;
    this.messageKey = messageKey;
    this.fieldErrors = fieldErrors;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

// MEDIA_SIZE_LIMIT -> errors.mediaSizeLimit
const messageKey = (code) =>
  `errors.${code.toLowerCase().replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase())}`;

export const appError = (statusCode, code, fieldErrors) =>
  new AppError(statusCode, code, messageKey(code), fieldErrors);
// 429: корбар бояд seconds сония интизор шавад.
export const tooMany = (code, seconds) =>
  new AppError(429, code, messageKey(code), undefined, seconds);
export const notFound = () => appError(404, "NOT_FOUND");
// ТЗ боби 3: ҷавоб барои маводи хусусӣ ва мавҷуднабуда якхела аст, то мавҷудияти он фош нашавад.
export const forbidden = () => appError(403, "FORBIDDEN");
export const invalid = (field, code = "INVALID") =>
  appError(400, "VALIDATION_FAILED", { [field]: { code } });
export const dbUnavailable = () =>
  new AppError(503, "DB_UNAVAILABLE", "errors.databaseUnavailable");

const DB_DOWN = new Set([
  "P1000",
  "P1001",
  "P1002",
  "P1008",
  "P1017",
  "P2024",
  "P2028",
]);
const STORAGE_DOWN = new Set([
  "ENOENT",
  "EACCES",
  "EPERM",
  "ENOSPC",
  "EROFS",
  "EIO",
  "EMFILE",
  "EBUSY",
]);

// Матни хатои дохилӣ ҳеҷ гоҳ ба ҷавоб намеравад, танҳо рамзи умумӣ.
export function toAppError(error) {
  if (error instanceof AppError) return error;
  if (
    error?.name === "PrismaClientInitializationError" ||
    DB_DOWN.has(error?.code)
  )
    return dbUnavailable();
  if (error?.name === "PrismaClientValidationError")
    return appError(400, "BAD_REQUEST");
  if (error?.code === "P2025" || error?.code === "P2003") return notFound();
  if (error?.code === "P2002") return appError(409, "CONFLICT");
  if (STORAGE_DOWN.has(error?.code))
    return appError(503, "STORAGE_UNAVAILABLE");
  return new AppError(500, "INTERNAL_ERROR", "errors.internal");
}

export function errorBody(error, requestId = crypto.randomUUID()) {
  return {
    code: error.code || "INTERNAL_ERROR",
    messageKey: error.messageKey || "errors.internal",
    ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
    ...(error.retryAfterSeconds
      ? { retryAfterSeconds: error.retryAfterSeconds }
      : {}),
    requestId,
  };
}
