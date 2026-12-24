import { Router } from "express";
import {
  getProfile,
  updateProfile,
} from "../controllers/profile.controller.js";
import { handle } from "../middleware/handle.js";

export const profileRoutes = Router();

profileRoutes.get("/:id", handle(getProfile));
profileRoutes.patch("/:id", handle(updateProfile));
