import { Router } from "express";
import {
  editScheduled,
  removeScheduled,
  sendScheduled,
} from "../controllers/scheduled.controller.js";
import { handle } from "../middleware/handle.js";

// Рӯйхат ва иловакунӣ дар /conversations/:id/scheduled.
export const scheduledRoutes = Router();

scheduledRoutes.patch("/:id", handle(editScheduled));
scheduledRoutes.delete("/:id", handle(removeScheduled));
scheduledRoutes.post("/:id/send", handle(sendScheduled));
