import { Router } from "express";
import {
  createDraft,
  getDraft,
  listDrafts,
  removeDraft,
  updateDraft,
} from "../controllers/draft.controller.js";
import { handle } from "../middleware/handle.js";

export const draftRoutes = Router();

draftRoutes.get("/", handle(listDrafts));
draftRoutes.post("/", handle(createDraft));
draftRoutes.get("/:id", handle(getDraft));
draftRoutes.put("/:id", handle(updateDraft));
draftRoutes.delete("/:id", handle(removeDraft));
