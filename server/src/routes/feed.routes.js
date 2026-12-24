import { Router } from "express";
import { getFeed, getFeedNews } from "../controllers/feed.controller.js";
import { handle } from "../middleware/handle.js";

export const feedRoutes = Router();

feedRoutes.get("/", handle(getFeed));
feedRoutes.get("/new", handle(getFeedNews));
