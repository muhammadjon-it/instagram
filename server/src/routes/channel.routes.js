import { Router } from "express";
import {
  createChannel,
  getChannelMembers,
  getChannels,
  joinChannel,
  leaveChannel,
  removeChannelMember,
} from "../controllers/channel.controller.js";
import { handle } from "../middleware/handle.js";

// Паём, emoji ва пурсиши канал: /api/messages (мисли гурӯҳ). Ном ва акс: PATCH /api/groups/:id.
export const channelRoutes = Router();

channelRoutes.get("/", handle(getChannels));
channelRoutes.post("/", handle(createChannel));
channelRoutes.post("/:id/join", handle(joinChannel));
channelRoutes.post("/:id/leave", handle(leaveChannel));
channelRoutes.get("/:id/members", handle(getChannelMembers));
channelRoutes.delete("/:id/members/:accountId", handle(removeChannelMember));
