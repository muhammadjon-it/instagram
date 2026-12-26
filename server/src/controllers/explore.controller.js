import { readExplore } from "../services/explore.js";
import { createFavoriteService } from "../services/favorite.js";
import { createHiddenWordsService } from "../services/hiddenWords.js";
import { createPreferenceService } from "../services/preference.js";
import { suggestAccounts } from "../services/suggestions.js";
import { ok } from "../utils/respond.js";

export const getExplore = async ({ db, actorId, query, rankedLists, now }) =>
  ok(await readExplore(db, actorId, query, { lists: rankedLists, now }));

export const getSuggestions = async ({ db, actorId, query, rankedLists }) =>
  ok(await suggestAccounts(db, actorId, query.cursor, rankedLists));
export const getPreferences = async ({ db, actorId, query }) =>
  ok(await createPreferenceService(db).list(actorId, query));
export const resetTaste = async ({ db, actorId, rankedLists, afterCommit }) => {
  afterCommit(() => rankedLists.drop(actorId));
  return ok(await createPreferenceService(db).reset(actorId));
};

export const getFavorites = async ({ db, actorId, query }) =>
  ok(await createFavoriteService(db).list(actorId, query));
export const addFavorite = async ({ db, actorId, params }) =>
  ok(await createFavoriteService(db).add(actorId, params.accountId));
export const removeFavorite = async ({ db, actorId, params }) =>
  ok(await createFavoriteService(db).remove(actorId, params.accountId));

export const getHiddenWords = async ({ db, actorId }) =>
  ok(await createHiddenWordsService(db).list(actorId));
export const addHiddenWords = async ({ db, actorId, body }) =>
  ok(await createHiddenWordsService(db).add(actorId, body.words));
export const removeHiddenWord = async ({ db, actorId, params }) =>
  ok(await createHiddenWordsService(db).remove(actorId, params.id));
