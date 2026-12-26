import { Router } from "express";
import {
  addReply,
  closeBusiness,
  editBusiness,
  editReply,
  getBusiness,
  getInsights,
  getPostInsights,
  getPostsInsights,
  getReplies,
  openBusiness,
  removeReply,
} from "../controllers/business.controller.js";
import { handle } from "../middleware/handle.js";

// Танҳо барои ҳисоби худ: ID-и ҳисоб дар суроға нест.
export const businessRoutes = Router();

businessRoutes.get("/", handle(getBusiness));
businessRoutes.post("/", handle(openBusiness));
businessRoutes.patch("/", handle(editBusiness));
businessRoutes.delete("/", handle(closeBusiness));
// Ҷавобҳои тайёр (R-175)
businessRoutes.get("/replies", handle(getReplies));
businessRoutes.post("/replies", handle(addReply));
businessRoutes.patch("/replies/:id", handle(editReply));
businessRoutes.delete("/replies/:id", handle(removeReply));

export const insightsRoutes = Router();

insightsRoutes.get("/", handle(getInsights));
insightsRoutes.get("/posts", handle(getPostsInsights));
insightsRoutes.get("/posts/:id", handle(getPostInsights));
