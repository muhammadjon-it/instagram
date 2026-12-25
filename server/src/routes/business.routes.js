import { Router } from "express";
import {
  closeBusiness,
  editBusiness,
  getBusiness,
  getInsights,
  getPostInsights,
  getPostsInsights,
  openBusiness,
} from "../controllers/business.controller.js";
import { handle } from "../middleware/handle.js";

// Танҳо барои ҳисоби худ: ID-и ҳисоб дар суроға нест.
export const businessRoutes = Router();

businessRoutes.get("/", handle(getBusiness));
businessRoutes.post("/", handle(openBusiness));
businessRoutes.patch("/", handle(editBusiness));
businessRoutes.delete("/", handle(closeBusiness));

export const insightsRoutes = Router();

insightsRoutes.get("/", handle(getInsights));
insightsRoutes.get("/posts", handle(getPostsInsights));
insightsRoutes.get("/posts/:id", handle(getPostInsights));
