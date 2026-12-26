import { Router } from "express";
import {
  addMembers,
  createGroup,
  leaveGroup,
  removeMember,
  updateGroup,
} from "../controllers/group.controller.js";
import { handle } from "../middleware/handle.js";

export const groupRoutes = Router();

groupRoutes.post("/", handle(createGroup));
groupRoutes.patch("/:id", handle(updateGroup));
groupRoutes.post("/:id/members", handle(addMembers));
groupRoutes.delete("/:id/members/:accountId", handle(removeMember));
groupRoutes.post("/:id/leave", handle(leaveGroup));
