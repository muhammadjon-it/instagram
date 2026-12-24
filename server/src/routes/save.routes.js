import { Router } from "express";
import {
  getSaves,
  savePost,
  unsavePost,
} from "../controllers/save.controller.js";
import { handle } from "../middleware/handle.js";

export const saveRoutes = Router();

saveRoutes.get("/", handle(getSaves));
saveRoutes.post("/", handle(savePost));
saveRoutes.delete("/:postId", handle(unsavePost));
