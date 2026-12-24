import express from "express";
import { authenticate as sessionAuthenticate } from "./middleware/auth.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { apiRoutes } from "./routes/index.js";
import { dbUnavailable, notFound } from "./utils/errors.js";
import { createSafeLogger } from "./utils/logger.js";

export function createApp({
  db,
  routes = apiRoutes,
  authenticate = sessionAuthenticate,
  logger = createSafeLogger(),
  ...deps
} = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.disable("etag");
  // Калиди такрорӣ дар query сатр мемонад, на массив.
  app.set("query parser", (search) =>
    Object.fromEntries(new URLSearchParams(search ?? "")),
  );
  Object.assign(app.locals, { db, authenticate, logger, deps });

  app.get("/health", (req, res) => {
    res.json({ ok: true });
  });
  app.use((req, res, next) => next(db ? undefined : dbUnavailable()));
  app.use("/api", routes);
  app.use((req, res, next) => next(notFound()));
  app.use(errorHandler);
  return app;
}
