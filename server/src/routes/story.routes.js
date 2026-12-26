import { Router } from "express";
import {
  addReminder,
  answerStory,
  createStory,
  getAccountStories,
  getAnswers,
  getArchivedStories,
  getBar,
  getEnding,
  getChain,
  getPendingStories,
  getStory,
  getViewers,
  likeStory,
  removeReminder,
  removeStory,
  replyStory,
  seeStory,
  unlikeStory,
  untagStory,
  updateStory,
  watchStory,
} from "../controllers/story.controller.js";
import { handle } from "../middleware/handle.js";

export const storyRoutes = Router();

storyRoutes.post("/", handle(createStory, { requireKey: true }));
storyRoutes.get("/bar", handle(getBar));
storyRoutes.get("/ending", handle(getEnding));
storyRoutes.get("/archive", handle(getArchivedStories));
storyRoutes.get("/pending", handle(getPendingStories));
storyRoutes.get("/chains/:chainId", handle(getChain));
storyRoutes.get("/account/:accountId", handle(getAccountStories));
storyRoutes.get("/:id", handle(getStory));
storyRoutes.patch("/:id", handle(updateStory));
storyRoutes.delete("/:id", handle(removeStory));
storyRoutes.put("/:id/view", handle(seeStory));
storyRoutes.delete("/:id/mentions/me", handle(untagStory));
storyRoutes.post("/:id/watch", handle(watchStory, { idempotent: false }));
storyRoutes.put("/:id/like", handle(likeStory));
storyRoutes.delete("/:id/like", handle(unlikeStory));
storyRoutes.post("/:id/reply", handle(replyStory, { idempotent: false }));
storyRoutes.get("/:id/viewers", handle(getViewers));
storyRoutes.get("/:id/elements/:elementId/answers", handle(getAnswers));
storyRoutes.put("/:id/elements/:elementId/reminder", handle(addReminder));
storyRoutes.delete("/:id/elements/:elementId/reminder", handle(removeReminder));
storyRoutes.post(
  "/:id/elements/:elementId/answers",
  handle(answerStory, { requireKey: true }),
);
