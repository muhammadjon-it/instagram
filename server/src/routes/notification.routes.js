import { Router } from "express";
import {
  getNotifications,
  readNotification,
  readNotifications,
} from "../controllers/notification.controller.js";
import { handle } from "../middleware/handle.js";

export const notificationRoutes = Router();

notificationRoutes.get("/", handle(getNotifications));
notificationRoutes.post("/read", handle(readNotifications));
notificationRoutes.post("/:id/read", handle(readNotification));
