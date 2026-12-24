import express from "express";
import { appError } from "../utils/errors.js";

const parseJson = express.json({ limit: 1_000_000, type: () => true });

// Бадани JSON-ро ба req.body мегузорад.
export function readJson(req, res, next) {
  parseJson(req, res, (error) => {
    if (error)
      return next(
        error.type === "entity.too.large"
          ? appError(413, "BODY_TOO_LARGE")
          : appError(400, "INVALID_JSON"),
      );
    if (Array.isArray(req.body)) return next(appError(400, "INVALID_JSON"));
    next();
  });
}
