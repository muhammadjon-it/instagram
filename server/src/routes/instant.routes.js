import { Router } from "express";
import {
  createCollage,
  createInstant,
  getInstantArchive,
  getInstants,
  getPeople,
  getStatuses,
  openInstant,
  removeInstant,
  replyToInstant,
  reportScreenshot,
  undoInstant,
} from "../controllers/instant.controller.js";
import { handle } from "../middleware/handle.js";

export const instantRoutes = Router();

instantRoutes.get("/", handle(getInstants));
instantRoutes.post("/", handle(createInstant, { requireKey: true }));
instantRoutes.get("/archive", handle(getInstantArchive));
instantRoutes.get("/people", handle(getPeople));
instantRoutes.post("/collage", handle(createCollage, { requireKey: true }));
instantRoutes.get("/:id/recipients", handle(getStatuses));
instantRoutes.post("/:id/screenshot", handle(reportScreenshot));
// Ҷавоб худи акс аст, пас такрор аз хотира дода намешавад.
instantRoutes.post("/:id/open", handle(openInstant, { idempotent: false }));
instantRoutes.post("/:id/undo", handle(undoInstant));
instantRoutes.post("/:id/reply", handle(replyToInstant, { idempotent: false }));
instantRoutes.delete("/:id", handle(removeInstant));
