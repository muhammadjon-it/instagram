import { createConversationService } from "../services/conversation.js";
import { ok } from "../utils/respond.js";

export const getConversation = async ({ db, actorId, params }) =>
  ok(await createConversationService(db).read(params.id, actorId));
