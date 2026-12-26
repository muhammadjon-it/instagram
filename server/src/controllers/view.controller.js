import { addView } from "../services/views.js";
import { ok } from "../utils/respond.js";

export const createView = async ({ db, actorId, body }) =>
  ok(await addView(db, actorId, body), 201);
