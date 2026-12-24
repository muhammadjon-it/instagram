import { Router } from "express";
import {
  addComment,
  getComments,
  getReplies,
  likeComment,
  manageComment,
  removeComment,
  unlikeComment,
} from "../controllers/comment.controller.js";
import { handle } from "../middleware/handle.js";

export const commentRoutes = Router();

commentRoutes.get("/", handle(getComments));
commentRoutes.post("/", handle(addComment, { requireKey: true }));
commentRoutes.get("/:id/replies", handle(getReplies));
commentRoutes.patch("/:id", handle(manageComment));
commentRoutes.delete("/:id", handle(removeComment));
commentRoutes.put("/:id/like", handle(likeComment));
commentRoutes.delete("/:id/like", handle(unlikeComment));
