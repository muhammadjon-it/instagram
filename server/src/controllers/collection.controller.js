import { createCollectionService } from "../services/collection.js";
import { ok } from "../utils/respond.js";

export const getCollections = async ({ db, actorId, query }) =>
  ok(await createCollectionService(db).list(actorId, query.postId));
export const addCollection = async ({ db, actorId, body }) =>
  ok(await createCollectionService(db).create(actorId, body), 201);
export const renameCollection = async ({ db, actorId, params, body }) =>
  ok(await createCollectionService(db).rename(params.id, actorId, body));
export const removeCollection = async ({ db, actorId, params }) =>
  ok(await createCollectionService(db).remove(params.id, actorId));
export const getMembers = async ({ db, actorId, params }) =>
  ok(await createCollectionService(db).members(params.id, actorId));
export const inviteMember = async ({ db, actorId, params }) =>
  ok(
    await createCollectionService(db).invite(
      params.id,
      actorId,
      params.accountId,
    ),
  );
export const acceptInvite = async ({ db, actorId, params }) =>
  ok(await createCollectionService(db).accept(params.id, actorId));
export const dismissMember = async ({ db, actorId, params }) =>
  ok(
    await createCollectionService(db).dismiss(
      params.id,
      actorId,
      params.accountId === "me" ? actorId : params.accountId,
    ),
  );
export const addToCollection = async ({ db, actorId, params }) =>
  ok(
    await createCollectionService(db).addPost(
      params.id,
      actorId,
      params.postId,
    ),
  );
export const removeFromCollection = async ({ db, actorId, params }) =>
  ok(
    await createCollectionService(db).removePost(
      params.id,
      actorId,
      params.postId,
    ),
  );
