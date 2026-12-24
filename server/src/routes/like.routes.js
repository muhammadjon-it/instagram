import { Router } from "express";
import { like, unlike } from "../controllers/like.controller.js";
import { handle } from "../middleware/handle.js";

export const likeRoutes = Router();

likeRoutes.post("/", handle(like));
likeRoutes.delete("/", handle(unlike));
