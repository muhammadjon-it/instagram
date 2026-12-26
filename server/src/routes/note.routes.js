import { Router } from "express";
import {
  getNotes,
  removeNote,
  replyToNote,
  saveNote,
} from "../controllers/note.controller.js";
import { handle } from "../middleware/handle.js";

export const noteRoutes = Router();

noteRoutes.get("/", handle(getNotes));
noteRoutes.put("/", handle(saveNote));
noteRoutes.delete("/", handle(removeNote));
// Калиди такрор clientMessageId аст, мисли /messages.
noteRoutes.post("/:id/reply", handle(replyToNote, { idempotent: false }));
