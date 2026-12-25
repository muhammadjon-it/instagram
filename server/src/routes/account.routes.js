import { Router } from "express";
import {
  getAbout,
  getAccount,
  setVisibility,
} from "../controllers/account.controller.js";
import { handle } from "../middleware/handle.js";

export const accountRoutes = Router();

accountRoutes.get("/:id", handle(getAccount));
accountRoutes.get("/:id/about", handle(getAbout));
accountRoutes.patch("/:id/visibility", handle(setVisibility));
