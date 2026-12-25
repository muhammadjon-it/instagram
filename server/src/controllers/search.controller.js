import { createSearchService } from "../services/search.js";
import { createSearchHistoryService } from "../services/searchHistory.js";
import { ok } from "../utils/respond.js";

export const search = async ({ db, actorId, query }) =>
  ok(await createSearchService(db).find(actorId, query));
export const getTag = async ({ db, actorId, params, query }) =>
  ok(await createSearchService(db).tag(params.tag, actorId, query.cursor));
export const getHistory = async ({ db, actorId }) =>
  ok(await createSearchHistoryService(db).list(actorId));
export const addHistory = async ({ db, actorId, body }) =>
  ok(await createSearchHistoryService(db).add(actorId, body), 201);
export const removeHistory = async ({ db, actorId, params }) =>
  ok(await createSearchHistoryService(db).remove(actorId, params.id));
export const clearHistory = async ({ db, actorId }) =>
  ok(await createSearchHistoryService(db).clear(actorId));
