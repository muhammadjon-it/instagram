import { createPeopleLists } from "../services/peopleLists.js";
import { ok } from "../utils/respond.js";

export const getLists = async ({ db, actorId }) =>
  ok(await createPeopleLists(db).all(actorId));
export const createList = async ({ db, actorId, body }) =>
  ok(await createPeopleLists(db).create(actorId, body), 201);
export const renameList = async ({ db, actorId, params, body }) =>
  ok(await createPeopleLists(db).rename(actorId, params.id, body));
export const deleteList = async ({ db, actorId, params }) =>
  ok(await createPeopleLists(db).remove(actorId, params.id));
export const getListMembers = async ({ db, actorId, params, query }) =>
  ok(await createPeopleLists(db).people(actorId, params.id, query));
const set =
  (on) =>
  async ({ db, actorId, params }) =>
    ok(
      await createPeopleLists(db).set(actorId, params.id, params.accountId, on),
    );
export const addListMember = set(true);
export const removeListMember = set(false);
