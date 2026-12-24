import { Router } from "express";
import {
  getAccount,
  setVisibility,
} from "../controllers/account.controller.js";
import { handle } from "../middleware/handle.js";

export const accountRoutes = Router();

accountRoutes.get("/:id", handle(getAccount));
accountRoutes.patch("/:id/visibility", handle(setVisibility));
