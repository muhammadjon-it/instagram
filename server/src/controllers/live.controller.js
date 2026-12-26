import { createLiveService } from "../services/live.js";
import { createLiveCommentService } from "../services/liveComment.js";
import { requireLive } from "../services/liveAccess.js";
import { ok } from "../utils/respond.js";
import { sendFile } from "./media.controller.js";

const service = ({ db, liveConfig, now }) =>
  createLiveService(db, { config: liveConfig, now });
const words = ({ db, now }) => createLiveCommentService(db, { now });
const changed = (ctx) =>
  ctx.afterCommit(() => ctx.liveRooms.changed(ctx.params.id));

export const getLimits = async (ctx) =>
  ok(await service(ctx).limits(ctx.actorId));
export async function startLive(ctx) {
  const { id } = await service(ctx).start(ctx.actorId, ctx.body);
  return ok({ id }, 201);
}
export const getLive = async (ctx) =>
  ok(await service(ctx).describe(ctx.params.id, ctx.actorId));
// Анҷом берун аз транзаксия меравад: баъди он ҳуҷра баста ва видео қатъ мешавад.
export async function endLive(ctx) {
  const { id } = ctx.params;
  await service(ctx).requireHost(id, ctx.actorId, { active: false });
  await ctx.liveRooms.finish(id, "HOST");
  return ok(await service(ctx).describe(id, ctx.actorId));
}
export async function changeLive(ctx) {
  await service(ctx).change(ctx.params.id, ctx.actorId, ctx.body);
  changed(ctx);
  return ok({ id: ctx.params.id });
}

export async function getViewers(ctx) {
  await service(ctx).requireHost(ctx.params.id, ctx.actorId);
  return ok({
    viewers: await service(ctx).viewers(ctx.liveRooms.viewers(ctx.params.id)),
  });
}
export async function removeViewer(ctx) {
  const { id, accountId } = ctx.params;
  await service(ctx).remove(id, ctx.actorId, accountId);
  ctx.afterCommit(() => ctx.liveRooms.kick(id, accountId, "REMOVED"));
  changed(ctx);
  return ok({ accountId });
}

export const getComments = async (ctx) => {
  await requireLive(ctx.db, ctx.params.id, ctx.actorId);
  return ok({ comments: await words(ctx).recent(ctx.params.id, ctx.actorId) });
};
export async function getQuestions(ctx) {
  await service(ctx).requireHost(ctx.params.id, ctx.actorId);
  return ok({
    questions: await words(ctx).questions(ctx.params.id, ctx.actorId),
  });
}
export async function addComment(ctx) {
  const { id } = ctx.params;
  const result = await words(ctx).add(id, ctx.actorId, ctx.body);
  ctx.afterCommit(() =>
    ctx.liveRooms
      .comment(id, result)
      .catch((error) =>
        ctx.logger.error("live.comment_failed", { errorName: error.name }),
      ),
  );
  return ok({ comment: result.comment }, 201);
}
export async function removeComment(ctx) {
  const { id, commentId } = ctx.params;
  await words(ctx).remove(id, commentId, ctx.actorId);
  ctx.afterCommit(() => ctx.liveRooms.commentRemoved(id, commentId));
  changed(ctx);
  return ok({ id: commentId });
}

export async function addGuest(ctx) {
  const { id } = ctx.params;
  const result = await service(ctx).addGuest(
    id,
    ctx.actorId,
    ctx.body.accountId,
  );
  changed(ctx);
  return ok(result);
}
export async function setGuest(ctx) {
  const { id, accountId } = ctx.params;
  const result = await service(ctx).setGuest(
    id,
    ctx.actorId,
    accountId,
    ctx.body.status,
  );
  changed(ctx);
  return ok(result);
}

export async function receiveRecording(ctx) {
  const { params, query, headers, stream, actorId } = ctx;
  return ok(
    await ctx.liveRecordings.receive(params.id, actorId, {
      part: params.part,
      fresh: query.fresh === "1",
      last: query.last === "1",
      type: headers["content-type"],
      stream,
    }),
  );
}
export const listRecordings = async (ctx) =>
  ok(await ctx.liveRecordings.list(ctx.actorId, ctx.query.cursor));
export async function readRecording(ctx) {
  const file = await ctx.liveRecordings.file(ctx.params.id, ctx.actorId);
  return sendFile(
    ctx,
    file,
    ctx.query.download === "1"
      ? { "content-disposition": `attachment; filename="${file.name}"` }
      : {},
  );
}
export async function removeRecording(ctx) {
  await ctx.liveRecordings.remove(ctx.params.id, ctx.actorId);
  return ok({ id: ctx.params.id });
}
export const makeReel = async (ctx) =>
  ok(
    await ctx.liveRecordings.toReel(ctx.params.id, ctx.actorId, ctx.body),
    201,
  );
