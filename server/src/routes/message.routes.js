import { Router } from "express";
import { sendMessage } from "../controllers/message.controller.js";
import { handle } from "../middleware/handle.js";

export const messageRoutes = Router();

// Калиди такрори паём clientMessageId аст, на Idempotency-Key.
messageRoutes.post("/", handle(sendMessage, { idempotent: false }));
