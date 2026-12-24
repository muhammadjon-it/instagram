import { Router } from "express";
import {
  createPostHandler,
  getPendingPosts,
  removePost,
  retryPostHandler,
  updatePost,
} from "../controllers/post.controller.js";
import { getPublication } from "../controllers/publication.controller.js";
import { handle } from "../middleware/handle.js";

export const postRoutes = Router();

postRoutes.post("/", handle(createPostHandler, { requireKey: true }));
postRoutes.get("/pending", handle(getPendingPosts));
postRoutes.get("/:id", handle(getPublication("post")));
postRoutes.patch("/:id", handle(updatePost));
postRoutes.delete("/:id", handle(removePost));
postRoutes.post("/:id/retry", handle(retryPostHandler));
