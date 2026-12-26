import { Router } from "express";
import {
  acceptConversation,
  clearConversation,
  configureConversation,
  getChanges,
  getConversation,
  getConversations,
  getFiles,
  getMessages,
  openConversation,
  searchConversations,
  seeConversation,
  vanishConversation,
} from "../controllers/conversation.controller.js";
import {
  addScheduled,
  getScheduled,
} from "../controllers/scheduled.controller.js";
import { handle } from "../middleware/handle.js";

export const conversationRoutes = Router();

conversationRoutes.get("/", handle(getConversations));
conversationRoutes.post("/", handle(openConversation));
conversationRoutes.get("/search", handle(searchConversations));
conversationRoutes.get("/:id", handle(getConversation));
conversationRoutes.patch("/:id", handle(configureConversation));
conversationRoutes.delete("/:id", handle(clearConversation));
conversationRoutes.get("/:id/scheduled", handle(getScheduled));
conversationRoutes.post("/:id/scheduled", handle(addScheduled));
conversationRoutes.get("/:id/messages", handle(getMessages));
conversationRoutes.get("/:id/changes", handle(getChanges));
conversationRoutes.get("/:id/media", handle(getFiles));
conversationRoutes.post("/:id/accept", handle(acceptConversation));
conversationRoutes.post("/:id/seen", handle(seeConversation));
conversationRoutes.put("/:id/vanish", handle(vanishConversation));
