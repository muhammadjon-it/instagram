import { Router } from "express";
import {
  addListMember,
  createList,
  deleteList,
  getListMembers,
  getLists,
  removeListMember,
  renameList,
} from "../controllers/peopleList.controller.js";
import { handle } from "../middleware/handle.js";

// id «story-hidden»: касоне, ки Story-и маро намебинанд.
export const peopleListRoutes = Router();

peopleListRoutes.get("/", handle(getLists));
peopleListRoutes.post("/", handle(createList));
peopleListRoutes.patch("/:id", handle(renameList));
peopleListRoutes.delete("/:id", handle(deleteList));
peopleListRoutes.get("/:id/members", handle(getListMembers));
peopleListRoutes.put("/:id/members/:accountId", handle(addListMember));
peopleListRoutes.delete("/:id/members/:accountId", handle(removeListMember));
