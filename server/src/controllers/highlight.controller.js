import { createHighlightService } from "../services/highlight.js";
import { ok } from "../utils/respond.js";

export const getHighlights = async ({ db, actorId, query }) =>
  ok(await createHighlightService(db).list(actorId, query.accountId));
export const getHighlight = async ({ db, actorId, params }) =>
  ok(await createHighlightService(db).get(actorId, params.id));
export const createHighlight = async ({ db, actorId, body }) =>
  ok(await createHighlightService(db).create(actorId, body), 201);
export const updateHighlight = async ({ db, actorId, params, body }) =>
  ok(await createHighlightService(db).update(actorId, params.id, body));
export const removeHighlight = async ({ db, actorId, params }) =>
  ok(await createHighlightService(db).remove(actorId, params.id));
