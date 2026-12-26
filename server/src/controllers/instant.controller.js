import { createInstantService } from "../services/instant.js";
import { ok } from "../utils/respond.js";
import { sendFile } from "./media.controller.js";
import { deliver, sender } from "./message.controller.js";

const service = ({ db, now }) => createInstantService(db, { now });
// Рӯйхат дар ҳар қабулкунанда худаш аз нав хонда мешавад, пас ҳуқуқ дар як ҷо мемонад.
const tell = ({ live, afterCommit }, ids) =>
  afterCommit(() => ids.forEach((id) => live?.emit(id, "instants", {})));

export const getInstants = async (ctx) =>
  ok(await service(ctx).list(ctx.actorId));
export const getInstantArchive = async (ctx) =>
  ok(await service(ctx).archive(ctx.actorId, ctx.query.cursor));

export async function createInstant(ctx) {
  const { id, recipients } = await service(ctx).create(ctx.actorId, ctx.body);
  tell(ctx, recipients);
  return ok({ id, sentTo: recipients.length }, 201);
}

// Аввал файл кушода мешавад, баъд қайд: хатои анбор тамошои ягонаро намесӯзонад.
export async function openInstant(ctx) {
  const { params, actorId, storage } = ctx;
  const instants = service(ctx);
  const { caption, file } = await instants.openable(params.id, actorId);
  const result = await sendFile(
    { storage, headers: {} },
    file,
    caption ? { "x-instant-caption": encodeURIComponent(caption) } : {},
  );
  try {
    await instants.markOpened(params.id, actorId);
  } catch (error) {
    result.stream.destroy();
    throw error;
  }
  tell(ctx, [actorId]);
  return result;
}
export async function undoInstant(ctx) {
  const { recipients, undone } = await service(ctx).undo(
    ctx.params.id,
    ctx.actorId,
  );
  tell(ctx, recipients);
  return ok({ id: ctx.params.id, undone });
}
export const replyToInstant = async (ctx) =>
  deliver(
    ctx,
    await service(ctx).reply(ctx.params.id, ctx.actorId, ctx.body, sender(ctx)),
  );
export async function removeInstant(ctx) {
  const { storage, logger, afterCommit, params, actorId } = ctx;
  const { keys, recipients } = await service(ctx).remove(params.id, actorId);
  afterCommit(() =>
    keys.forEach((key) =>
      storage.remove(key).catch((error) =>
        logger.error("media.remove_failed", {
          errorName: error.name,
          errorCode: error.code,
        }),
      ),
    ),
  );
  tell(ctx, recipients);
  return ok({ id: params.id });
}
