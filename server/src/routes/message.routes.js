import { Router } from "express";
import {
  editMessage,
  reactToMessage,
  removeReaction,
  sendMessage,
  translate,
  unsendMessage,
} from "../controllers/message.controller.js";
import { handle } from "../middleware/handle.js";

export const messageRoutes = Router();

// Калиди такрори паём clientMessageId аст, на Idempotency-Key.
messageRoutes.post("/", handle(sendMessage, { idempotent: false }));
messageRoutes.post("/:id/translation", handle(translate));
messageRoutes.patch("/:id", handle(editMessage, { idempotent: false }));
messageRoutes.delete("/:id", handle(unsendMessage, { idempotent: false }));
messageRoutes.put("/:id/reaction", handle(reactToMessage));
messageRoutes.delete("/:id/reaction", handle(removeReaction));
