import { Router } from "express";
import {
  addHistory,
  clearHistory,
  getHistory,
  getTag,
  removeHistory,
  search,
} from "../controllers/search.controller.js";
import { handle } from "../middleware/handle.js";

export const searchRoutes = Router();

searchRoutes.get("/", handle(search));
searchRoutes.get("/tags/:tag", handle(getTag));
searchRoutes.get("/history", handle(getHistory));
searchRoutes.post("/history", handle(addHistory));
searchRoutes.delete("/history", handle(clearHistory));
searchRoutes.delete("/history/:id", handle(removeHistory));
