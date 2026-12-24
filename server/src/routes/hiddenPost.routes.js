import { Router } from "express";
import { hide, unhide } from "../controllers/hiddenPost.controller.js";
import { handle } from "../middleware/handle.js";

export const hiddenPostRoutes = Router();

hiddenPostRoutes.put("/:postId", handle(hide));
hiddenPostRoutes.delete("/:postId", handle(unhide));
