import { Router } from "express";
import { createView } from "../controllers/view.controller.js";
import { handle } from "../middleware/handle.js";

export const viewRoutes = Router();

viewRoutes.post("/", handle(createView));
