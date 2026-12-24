import { Router } from "express";
import {
  decideFollow,
  removeFollow,
  requestFollow,
} from "../controllers/follow.controller.js";
import { handle } from "../middleware/handle.js";

export const followRoutes = Router();

followRoutes.post("/", handle(requestFollow));
followRoutes.patch("/decision", handle(decideFollow));
followRoutes.delete("/:id", handle(removeFollow));
