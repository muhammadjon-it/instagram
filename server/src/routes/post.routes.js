import { Router } from "express";
import { viewPost } from "../controllers/business.controller.js";
import {
  answerCollaboration,
  arrangeSlides,
  archive,
  createPostHandler,
  getArchivedPosts,
  getPendingPosts,
  getScheduledPosts,
  publishNow,
  removePost,
  retryPostHandler,
  translate,
  untagMe,
  updateTag,
  updatePost,
} from "../controllers/post.controller.js";
import {
  clearPreference,
  setPreference,
} from "../controllers/preference.controller.js";
import { getPublication } from "../controllers/publication.controller.js";
import { handle } from "../middleware/handle.js";

export const postRoutes = Router();

postRoutes.post("/", handle(createPostHandler, { requireKey: true }));
postRoutes.get("/pending", handle(getPendingPosts));
postRoutes.get("/archived", handle(getArchivedPosts));
postRoutes.get("/scheduled", handle(getScheduledPosts));
postRoutes.get("/:id", handle(getPublication));
postRoutes.patch("/:id", handle(updatePost));
postRoutes.delete("/:id", handle(removePost));
postRoutes.put("/:id/slides", handle(arrangeSlides));
postRoutes.post("/:id/archive", handle(archive(true)));
postRoutes.post("/:id/restore", handle(archive(false)));
postRoutes.post("/:id/publish", handle(publishNow));
postRoutes.put("/:id/collaboration", handle(answerCollaboration(true)));
postRoutes.delete("/:id/collaboration", handle(answerCollaboration(false)));
postRoutes.post("/:id/retry", handle(retryPostHandler));
postRoutes.post("/:id/views", handle(viewPost));
postRoutes.patch("/:id/people/me", handle(updateTag));
postRoutes.delete("/:id/people/me", handle(untagMe));
postRoutes.post("/:id/translation", handle(translate));
postRoutes.put("/:id/preference", handle(setPreference));
postRoutes.delete("/:id/preference", handle(clearPreference));
