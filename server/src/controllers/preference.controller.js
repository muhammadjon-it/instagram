import { createPreferenceService } from "../services/preference.js";
import { ok } from "../utils/respond.js";

export const setPreference = async ({ db, actorId, params, body }) =>
  ok(await createPreferenceService(db).set(actorId, params.id, body.kind));
export const clearPreference = async ({ db, actorId, params }) =>
  ok(await createPreferenceService(db).clear(actorId, params.id));
export const suggestAccount =
  (suggested) =>
  async ({ db, actorId, params }) =>
    ok(
      await createPreferenceService(db).suggest(actorId, params.id, suggested),
    );
