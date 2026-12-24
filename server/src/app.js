import express from "express";
import { authenticate as sessionAuthenticate } from "./middleware/auth.js";
import { checkOrigin } from "./middleware/checkOrigin.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { apiRoutes } from "./routes/index.js";
import { dbUnavailable, notFound } from "./utils/errors.js";
import { createSafeLogger } from "./utils/logger.js";

export function createApp({
  db,
  routes = apiRoutes,
  authenticate = sessionAuthenticate,
  logger = createSafeLogger(),
  now = () => new Date(),
  origins = ["http://localhost:3000"],
  secure = false,
  ...deps
} = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.disable("etag");
  // Калиди такрорӣ дар query сатр мемонад, на массив.
  app.set("query parser", (search) =>
    Object.fromEntries(new URLSearchParams(search ?? "")),
  );
  Object.assign(app.locals, {
    db,
    authenticate,
    logger,
    deps: { ...deps, now, origins, secure },
  });

  app.get("/health", (req, res) => {
    res.json({ ok: true });
  });
  app.use((req, res, next) => next(db ? undefined : dbUnavailable()));
  app.use("/api", checkOrigin, routes);
  app.use((req, res, next) => next(notFound()));
  app.use(errorHandler);
  return app;
}
