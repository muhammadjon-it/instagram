import { appError } from "../utils/errors.js";

const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

// Браузер бо дархости тағйирдиҳанда ҳамеша Origin мефиристад. Сомонаи бегона набояд бо cookie-и корбар амал кунад.
export function checkOrigin(req, res, next) {
  const { origin } = req.headers;
  const foreign =
    !SAFE.has(req.method) &&
    origin !== undefined &&
    !req.app.locals.deps.origins.includes(origin);
  next(foreign ? appError(403, "ORIGIN_NOT_ALLOWED") : undefined);
}
