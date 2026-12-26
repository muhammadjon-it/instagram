import { deliver, sender } from "./message.controller.js";
import { createNoteService } from "../services/note.js";
import { ok } from "../utils/respond.js";

export const getNotes = async ({ db, actorId }) =>
  ok(await createNoteService(db).list(actorId));
export const saveNote = async ({ db, actorId, body }) =>
  ok(await createNoteService(db).save(actorId, body));
export const removeNote = async ({ db, actorId }) =>
  ok(await createNoteService(db).remove(actorId));
export const getNoteComments = async ({ db, actorId, params }) =>
  ok(await createNoteService(db).comments(params.id, actorId));
export const addNoteComment = async ({ db, actorId, params, body }) =>
  ok(await createNoteService(db).comment(params.id, actorId, body), 201);
export const removeNoteComment = async ({ db, actorId, params }) =>
  ok(await createNoteService(db).removeComment(params.id, actorId));
export const replyToNote = async (ctx) =>
  deliver(
    ctx,
    await createNoteService(ctx.db).reply(
      ctx.params.id,
      ctx.actorId,
      ctx.body,
      sender(ctx),
    ),
  );
