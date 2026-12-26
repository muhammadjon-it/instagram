import { Router } from "express";
import {
  checkSubtitles,
  clearHistory,
  downloadReel,
  getDrafts,
  getHistory,
  getReel,
  getSubtitles,
  getTemplate,
  listReels,
  patchReel,
  postReel,
  postTrialOpen,
  publishDraft,
  startView,
  updateView,
} from "../controllers/reel.controller.js";
import { handle } from "../middleware/handle.js";

// Ҳазф, бойгонӣ, Retry, лайк, шарҳ, захира ва бознашр: /api/posts/:id (Reel навъи пост аст).
export const reelRoutes = Router();

reelRoutes.get("/", handle(listReels));
reelRoutes.post("/", handle(postReel, { requireKey: true }));
reelRoutes.get("/drafts", handle(getDrafts));
reelRoutes.get("/history", handle(getHistory));
reelRoutes.delete("/history", handle(clearHistory));
reelRoutes.delete("/history/:postId", handle(clearHistory));
reelRoutes.patch("/views/:viewId", handle(updateView));
reelRoutes.post("/subtitles", handle(checkSubtitles));
reelRoutes.get("/:id/subtitles", handle(getSubtitles));
reelRoutes.get("/:id/template", handle(getTemplate));
reelRoutes.post("/:id/open", handle(postTrialOpen));
reelRoutes.get("/:id", handle(getReel));
reelRoutes.patch("/:id", handle(patchReel, { idempotent: false }));
reelRoutes.post("/:id/publish", handle(publishDraft));
reelRoutes.post("/:id/views", handle(startView));
reelRoutes.get("/:id/download", handle(downloadReel));
