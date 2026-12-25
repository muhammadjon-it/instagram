import { createAccountService } from "../services/account.js";
import { ok } from "../utils/respond.js";

export const getAccount = async ({ db, actorId, params }) =>
  ok(await createAccountService(db).read(params.id, actorId));
export const getAbout = async ({ db, actorId, params }) =>
  ok(await createAccountService(db).about(params.id, actorId));
export const setVisibility = async ({ db, actorId, params, body }) =>
  ok(
    await createAccountService(db).setVisibility(
      params.id,
      actorId,
      body.visibility,
    ),
  );
