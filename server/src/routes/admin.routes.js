import { Router } from "express";
import {
  banAccount,
  decide,
  getActions,
  getReport,
  getReports,
  getStats,
  getUsers,
  readReportedMedia,
  readReportedPoster,
  setLanguage,
  unbanAccount,
} from "../controllers/admin.controller.js";
import { requireAdmin } from "../middleware/admin.js";
import { handle } from "../middleware/handle.js";

export const adminRoutes = Router();

adminRoutes.use(requireAdmin);

adminRoutes.patch("/language", handle(setLanguage));
adminRoutes.get("/stats", handle(getStats));
adminRoutes.get("/reports", handle(getReports));
adminRoutes.get("/reports/:kind/:targetId", handle(getReport));
// { action: DISMISS | HIDE | RESTORE, reason }
adminRoutes.post("/reports/:kind/:targetId", handle(decide));
adminRoutes.get("/users", handle(getUsers));
adminRoutes.post("/users/:id/ban", handle(banAccount));
adminRoutes.post("/users/:id/unban", handle(unbanAccount));
adminRoutes.get("/actions", handle(getActions));
adminRoutes.get("/media/:id", handle(readReportedMedia));
adminRoutes.get("/media/:id/poster", handle(readReportedPoster));
