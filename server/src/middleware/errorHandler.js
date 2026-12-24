import { errorBody, notFound, toAppError } from "../utils/errors.js";
import { respond } from "../utils/respond.js";

// Чор аргумент лозим аст: Express танҳо ҳамин хел онро коркарди хато мешуморад.
export async function errorHandler(error, req, res, next) {
  const { logger } = req.app.locals;
  if (res.headersSent || res.destroyed) {
    logger.error("response.failed", {
      errorName: error?.name,
      errorCode: error?.code,
    });
    return res.destroy();
  }
  // %-рамзи вайрон дар суроға: чунин саҳифа нест.
  const known = error instanceof URIError ? notFound() : toAppError(error);
  const body = errorBody(known);
  if (known.statusCode >= 500)
    logger.error("request.failed", {
      method: req.method,
      requestId: body.requestId,
      code: known.code,
      errorName: error?.name,
      errorCode: error?.code,
    });
  await respond(req, res, { statusCode: known.statusCode, body });
}
