import { Router } from "express";
import {
  addNoteComment,
  getNoteComments,
  getNotes,
  removeNote,
  removeNoteComment,
  replyToNote,
  saveNote,
} from "../controllers/note.controller.js";
import { handle } from "../middleware/handle.js";

export const noteRoutes = Router();

noteRoutes.get("/", handle(getNotes));
noteRoutes.put("/", handle(saveNote));
noteRoutes.delete("/", handle(removeNote));
noteRoutes.get("/:id/comments", handle(getNoteComments));
noteRoutes.post("/:id/comments", handle(addNoteComment));
noteRoutes.delete("/comments/:id", handle(removeNoteComment));
// Калиди такрор clientMessageId аст, мисли /messages.
noteRoutes.post("/:id/reply", handle(replyToNote, { idempotent: false }));
