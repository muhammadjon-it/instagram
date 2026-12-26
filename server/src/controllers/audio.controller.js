import { createAudioService } from "../services/audio.js";
import { ok } from "../utils/respond.js";

export const getAudio = async ({ db, actorId, params }) =>
  ok(await createAudioService(db).get(params.id, actorId));
export const listAudio = async ({ db, actorId, query }) =>
  ok(await createAudioService(db).list(actorId, query.q));
export const browseAudio = async ({ db, actorId, query }) =>
  ok(await createAudioService(db).browse(actorId, query));
export const getAudioReels = async ({ db, actorId, params, query }) =>
  ok(await createAudioService(db).reels(params.id, actorId, query.cursor));
export const getSavedAudio = async ({ db, actorId, query }) =>
  ok(await createAudioService(db).saved(actorId, query.cursor));
export const uploadAudio = async ({
  db,
  actorId,
  body,
  pipeline,
  afterCommit,
}) => {
  const audio = await createAudioService(db).upload(actorId, body);
  afterCommit(() => pipeline.enqueue(body.mediaId));
  return ok(audio, 201);
};
export const saveAudio = async ({ db, actorId, params }) =>
  ok(await createAudioService(db).save(params.id, actorId));
export const unsaveAudio = async ({ db, actorId, params }) =>
  ok(await createAudioService(db).unsave(params.id, actorId));
