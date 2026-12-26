import { Router } from "express";
import {
  answerPlan,
  cancelPlan,
  closePoll,
  editMessage,
  pinMessage,
  reactToMessage,
  removeReaction,
  sendMessage,
  translate,
  unpinMessage,
  unsendMessage,
  votePoll,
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
messageRoutes.put("/:id/pin", handle(pinMessage));
messageRoutes.delete("/:id/pin", handle(unpinMessage));
messageRoutes.put("/:id/vote", handle(votePoll));
messageRoutes.post("/:id/close", handle(closePoll));
messageRoutes.put("/:id/answer", handle(answerPlan));
messageRoutes.post("/:id/cancel", handle(cancelPlan));
