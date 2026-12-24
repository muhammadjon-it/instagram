import { Router } from "express";
import {
  downloadExport,
  getSettings,
  reportProblem,
  startExport,
  updateSettings,
} from "../controllers/settings.controller.js";
import { handle } from "../middleware/handle.js";

export const settingsRoutes = Router();

settingsRoutes.get("/", handle(getSettings));
settingsRoutes.patch("/", handle(updateSettings, { idempotent: false }));
settingsRoutes.post("/problems", handle(reportProblem));
settingsRoutes.post("/export", handle(startExport, { idempotent: false }));
settingsRoutes.get("/export/:part", handle(downloadExport));
