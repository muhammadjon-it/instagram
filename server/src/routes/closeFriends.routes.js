import { Router } from "express";
import {
  addCloseFriend,
  getCloseFriends,
  removeCloseFriend,
} from "../controllers/closeFriends.controller.js";
import { handle } from "../middleware/handle.js";

export const closeFriendsRoutes = Router();

closeFriendsRoutes.get("/", handle(getCloseFriends));
closeFriendsRoutes.put("/:accountId", handle(addCloseFriend));
closeFriendsRoutes.delete("/:accountId", handle(removeCloseFriend));
