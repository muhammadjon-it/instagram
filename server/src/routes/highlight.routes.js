import { Router } from "express";
import {
  createHighlight,
  getHighlight,
  getHighlights,
  removeHighlight,
  updateHighlight,
} from "../controllers/highlight.controller.js";
import { handle } from "../middleware/handle.js";

export const highlightRoutes = Router();

highlightRoutes.get("/", handle(getHighlights));
highlightRoutes.post("/", handle(createHighlight, { requireKey: true }));
highlightRoutes.get("/:id", handle(getHighlight));
highlightRoutes.patch("/:id", handle(updateHighlight));
highlightRoutes.delete("/:id", handle(removeHighlight));
