export function createMessageService(db) {
  return {
    async send(conversationId, senderId, clientMessageId, body) {
      return db.message.upsert({ where: { conversationId_senderId_clientMessageId: { conversationId, senderId, clientMessageId } }, update: {}, create: { conversationId, senderId, clientMessageId, body } });
    },
  };
}
