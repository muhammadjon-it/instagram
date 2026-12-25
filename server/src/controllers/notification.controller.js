import { createNotificationService } from "../services/notification.js";
import { ok } from "../utils/respond.js";

export const getNotifications = async ({ db, actorId, query }) =>
  ok(await createNotificationService(db).list(actorId, query));
export const readNotification = async ({ db, actorId, params }) =>
  ok(await createNotificationService(db).read(actorId, params.id));
export const readNotifications = async ({ db, actorId }) =>
  ok(await createNotificationService(db).readAll(actorId));
