import { createNoteService } from "../services/note.js";
import { ok } from "../utils/respond.js";

export const getNotes = async ({ db, actorId }) =>
  ok(await createNoteService(db).list(actorId));
export const saveNote = async ({ db, actorId, body }) =>
  ok(await createNoteService(db).save(actorId, body));
export const removeNote = async ({ db, actorId }) =>
  ok(await createNoteService(db).remove(actorId));
export async function replyToNote({ db, actorId, params, body }) {
  const { message, duplicate } = await createNoteService(db).reply(
    params.id,
    actorId,
    body,
  );
  return ok(message, duplicate ? 200 : 201);
}
