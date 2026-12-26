import { Router } from "express";
import { readMedia, readPoster } from "../controllers/media.controller.js";
import { handle } from "../middleware/handle.js";

export const mediaRoutes = Router();

mediaRoutes.get("/:id", handle(readMedia));
mediaRoutes.get("/:id/poster", handle(readPoster));
