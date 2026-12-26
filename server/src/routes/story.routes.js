import { Router } from "express";
import {
  answerStory,
  createStory,
  getAccountStories,
  getAnswers,
  getArchivedStories,
  getBar,
  getPendingStories,
  getStory,
  getViewers,
  labelStory,
  likeStory,
  removeStory,
  replyStory,
  seeStory,
  unlikeStory,
} from "../controllers/story.controller.js";
import { handle } from "../middleware/handle.js";

export const storyRoutes = Router();

storyRoutes.post("/", handle(createStory, { requireKey: true }));
storyRoutes.get("/bar", handle(getBar));
storyRoutes.get("/archive", handle(getArchivedStories));
storyRoutes.get("/pending", handle(getPendingStories));
storyRoutes.get("/account/:accountId", handle(getAccountStories));
storyRoutes.get("/:id", handle(getStory));
storyRoutes.patch("/:id", handle(labelStory));
storyRoutes.delete("/:id", handle(removeStory));
storyRoutes.put("/:id/view", handle(seeStory));
storyRoutes.put("/:id/like", handle(likeStory));
storyRoutes.delete("/:id/like", handle(unlikeStory));
storyRoutes.post("/:id/reply", handle(replyStory, { idempotent: false }));
storyRoutes.get("/:id/viewers", handle(getViewers));
storyRoutes.get("/:id/elements/:elementId/answers", handle(getAnswers));
storyRoutes.post(
  "/:id/elements/:elementId/answers",
  handle(answerStory, { requireKey: true }),
);
