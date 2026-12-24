import { createMessageService } from "../services/message.js";
import { ok } from "../utils/respond.js";

export async function sendMessage({ db, actorId, body, headers }) {
  const { message, duplicate } = await createMessageService(db).send({
    conversationId: body.conversationId,
    body: body.body,
    mediaId: body.mediaId,
    senderId: actorId,
    clientMessageId: body.clientMessageId ?? headers["idempotency-key"],
  });
  return ok(message, duplicate ? 200 : 201);
}
