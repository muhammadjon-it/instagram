import { Router } from "express";
import { addReport } from "../controllers/report.controller.js";
import { handle } from "../middleware/handle.js";

export const reportRoutes = Router();

reportRoutes.post("/", handle(addReport));
