import { invalid } from '../http/errors.js';
import { createConversationService } from './conversation.js';

export function createMessageService(db) {
  return {
    async send({ conversationId, senderId, clientMessageId, body }) {
      if (typeof conversationId !== 'string') throw invalid('conversationId');
      if (typeof clientMessageId !== 'string' || !clientMessageId || clientMessageId.length > 200) throw invalid('clientMessageId');
      if (typeof body !== 'string' || !body.trim() || body.length > 1000) throw invalid('body');
      const participantIds = await createConversationService(db).requireMember(conversationId, senderId);
      const { count } = await db.message.createMany({ data: [{ conversationId, senderId, clientMessageId, body }], skipDuplicates: true });
      const message = await db.message.findUniqueOrThrow({ where: { conversationId_senderId_clientMessageId: { conversationId, senderId, clientMessageId } } });
      return { message, participantIds, duplicate: count === 0 };
    },
  };
}
