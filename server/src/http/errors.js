export class AppError extends Error {
  constructor(statusCode, code, messageKey, fieldErrors) {
    super(messageKey);
    this.statusCode = statusCode;
    this.code = code;
    this.messageKey = messageKey;
    this.fieldErrors = fieldErrors;
  }
}

export function errorBody(error, requestId = crypto.randomUUID()) {
  return { code: error.code || 'INTERNAL_ERROR', messageKey: error.messageKey || 'errors.internal', ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}), requestId };
}
