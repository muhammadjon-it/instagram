import { Router } from "express";
import {
  browseAudio,
  getAudio,
  getAudioReels,
  getSavedAudio,
  listAudio,
  saveAudio,
  unsaveAudio,
  uploadAudio,
} from "../controllers/audio.controller.js";
import { handle } from "../middleware/handle.js";

export const audioRoutes = Router();

audioRoutes.get("/", handle(listAudio));
audioRoutes.post("/", handle(uploadAudio));
audioRoutes.get("/browse", handle(browseAudio));
audioRoutes.get("/saved", handle(getSavedAudio));
audioRoutes.get("/:id", handle(getAudio));
audioRoutes.get("/:id/reels", handle(getAudioReels));
audioRoutes.put("/:id/save", handle(saveAudio));
audioRoutes.delete("/:id/save", handle(unsaveAudio));
