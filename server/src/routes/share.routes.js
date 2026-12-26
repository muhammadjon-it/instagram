import { Router } from "express";
import { getSharePeople, sendShare } from "../controllers/share.controller.js";
import { handle } from "../middleware/handle.js";

export const shareRoutes = Router();

// Калиди такрор key дар бадан аст: ба ҳар қабулкунанда clientMessageId мешавад.
shareRoutes.post("/", handle(sendShare, { idempotent: false }));
shareRoutes.get("/people", handle(getSharePeople));
