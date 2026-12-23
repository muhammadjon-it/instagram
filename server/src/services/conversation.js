export function createConversationService(db) {
  return {
    async create() { return db.conversation.create({ data: {} }); },
    async messages(conversationId) { return db.message.findMany({ where: { conversationId }, orderBy: { createdAt: 'asc' } }); },
  };
}
