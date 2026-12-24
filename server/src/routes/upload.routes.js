import { Router } from "express";
import {
  completeUpload,
  initUpload,
  receiveUpload,
  retryUpload,
  uploadStatus,
} from "../controllers/upload.controller.js";
import { handle } from "../middleware/handle.js";
import { readJson } from "../middleware/readJson.js";

export const uploadRoutes = Router();

// Ин route байтҳои файлро мегирад, пас бояд пеш аз readJson истад.
uploadRoutes.put("/:id/content", handle(receiveUpload, { idempotent: false }));

uploadRoutes.use(readJson);
uploadRoutes.post("/init", handle(initUpload, { requireKey: true }));
uploadRoutes.get("/:id", handle(uploadStatus));
uploadRoutes.post("/:id/complete", handle(completeUpload));
uploadRoutes.post("/:id/retry", handle(retryUpload));
