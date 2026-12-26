import { Router } from "express";
import {
  decideFollow,
  getRequests,
  removeFollow,
  removeFollower,
  requestFollow,
} from "../controllers/follow.controller.js";
import { handle } from "../middleware/handle.js";

export const followRoutes = Router();

followRoutes.post("/", handle(requestFollow));
followRoutes.get("/requests", handle(getRequests));
followRoutes.delete("/followers/:id", handle(removeFollower));
followRoutes.patch("/decision", handle(decideFollow));
followRoutes.delete("/:id", handle(removeFollow));
