import { Router } from "express";
import * as live from "../controllers/live.controller.js";
import { handle } from "../middleware/handle.js";
import { readJson } from "../middleware/readJson.js";

export const liveRoutes = Router();

// Ин route байтҳои сабтро мегирад, пас бояд пеш аз readJson истад.
liveRoutes.put(
  "/:id/recording/:part",
  handle(live.receiveRecording, { idempotent: false }),
);
liveRoutes.use(readJson);

liveRoutes.get("/limits", handle(live.getLimits));
liveRoutes.get("/recordings", handle(live.listRecordings));
liveRoutes.get("/recordings/:id/file", handle(live.readRecording));
liveRoutes.delete(
  "/recordings/:id",
  handle(live.removeRecording, { idempotent: false }),
);
liveRoutes.post(
  "/recordings/:id/reel",
  handle(live.makeReel, { idempotent: false }),
);

liveRoutes.post("/", handle(live.startLive, { requireKey: true }));
liveRoutes.get("/:id", handle(live.getLive));
liveRoutes.patch("/:id", handle(live.changeLive));
liveRoutes.post("/:id/end", handle(live.endLive, { idempotent: false }));
liveRoutes.get("/:id/viewers", handle(live.getViewers));
liveRoutes.delete("/:id/viewers/:accountId", handle(live.removeViewer));
liveRoutes.get("/:id/comments", handle(live.getComments));
liveRoutes.post("/:id/comments", handle(live.addComment));
liveRoutes.delete("/:id/comments/:commentId", handle(live.removeComment));
liveRoutes.get("/:id/questions", handle(live.getQuestions));
liveRoutes.post("/:id/guests", handle(live.addGuest));
liveRoutes.patch("/:id/guests/:accountId", handle(live.setGuest));
