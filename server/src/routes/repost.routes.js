import { Router } from "express";
import {
  addRepost,
  getReposts,
  removeRepost,
} from "../controllers/repost.controller.js";
import { handle } from "../middleware/handle.js";

export const repostRoutes = Router();

repostRoutes.get("/", handle(getReposts));
repostRoutes.post("/", handle(addRepost));
repostRoutes.delete("/:postId", handle(removeRepost));
