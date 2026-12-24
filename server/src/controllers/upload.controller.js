import { ok } from "../utils/respond.js";

const queue = ({ upload, queued }, { pipeline, afterCommit }) => {
  if (queued) afterCommit(() => pipeline.enqueue(upload.id));
  return ok(upload, 202);
};

export const initUpload = async ({ db, uploads, actorId, body }) =>
  ok(await uploads.init(db, actorId, body), 201);
export const receiveUpload = async ({ uploads, actorId, params, stream }) =>
  ok(await uploads.receive(actorId, params.id, stream));
export const uploadStatus = async ({ db, uploads, actorId, params }) =>
  ok(await uploads.status(db, actorId, params.id));
export const completeUpload = async (ctx) =>
  queue(await ctx.uploads.complete(ctx.db, ctx.actorId, ctx.params.id), ctx);
export const retryUpload = async (ctx) =>
  queue(await ctx.uploads.retry(ctx.db, ctx.actorId, ctx.params.id), ctx);
