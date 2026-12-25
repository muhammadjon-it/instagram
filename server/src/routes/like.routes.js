import { Router } from "express";
import { getLikes, like, unlike } from "../controllers/like.controller.js";
import { handle } from "../middleware/handle.js";

export const likeRoutes = Router();

likeRoutes.get("/", handle(getLikes));
likeRoutes.post("/", handle(like));
likeRoutes.delete("/", handle(unlike));
