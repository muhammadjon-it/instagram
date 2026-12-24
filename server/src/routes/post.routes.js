import { Router } from "express";
import { createPostHandler } from "../controllers/post.controller.js";
import { getPublication } from "../controllers/publication.controller.js";
import { handle } from "../middleware/handle.js";

export const postRoutes = Router();

postRoutes.post("/", handle(createPostHandler, { requireKey: true }));
postRoutes.get("/:id", handle(getPublication("post")));
