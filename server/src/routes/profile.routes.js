import { Router } from "express";
import {
  arrangeGrid,
  getBlocked,
  getFollowers,
  getFollowing,
  getProfile,
  getProfileByUsername,
  getProfileContent,
  getTagged,
  resetGrid,
  setPin,
  updateProfile,
  updateRestriction,
} from "../controllers/profile.controller.js";
import { viewProfile } from "../controllers/business.controller.js";
import { suggestAccount } from "../controllers/preference.controller.js";
import { handle } from "../middleware/handle.js";

export const profileRoutes = Router();

profileRoutes.get("/blocked", handle(getBlocked));
profileRoutes.get("/by-username/:username", handle(getProfileByUsername));

profileRoutes.get("/:id", handle(getProfile));
profileRoutes.patch("/:id", handle(updateProfile));
profileRoutes.get("/:id/tagged", handle(getTagged));
profileRoutes.get("/:id/followers", handle(getFollowers));
profileRoutes.get("/:id/following", handle(getFollowing));
profileRoutes.patch("/:id/restriction", handle(updateRestriction));
// DELETE: ин ҳисоб дигар тавсия намешавад (R-069), PUT: аз нав иҷозат
profileRoutes.put("/:id/suggestions", handle(suggestAccount(true)));
profileRoutes.delete("/:id/suggestions", handle(suggestAccount(false)));
profileRoutes.post("/:id/views", handle(viewProfile));
// kind: posts ё reels
profileRoutes.get("/:id/content/:kind", handle(getProfileContent));
profileRoutes.put("/:id/grid", handle(arrangeGrid));
profileRoutes.delete("/:id/grid", handle(resetGrid));
profileRoutes.put("/:id/pins/:kind/:itemId", handle(setPin(true)));
profileRoutes.delete("/:id/pins/:kind/:itemId", handle(setPin(false)));
