import { canAccessConversation } from '../auth/permissions.js';
import { forbidden, notFound } from '../http/errors.js';

export function createConversationService(db) {
  return {
    async create(accountIds) {
      return db.conversation.create({ data: { participants: { create: [...new Set(accountIds)].map((accountId) => ({ accountId })) } } });
    },
    async requireMember(conversationId, viewerId) {
      const found = await db.conversation.findUnique({ where: { id: conversationId }, select: { participants: { select: { accountId: true } } } });
      if (!found) throw notFound();
      const participantIds = found.participants.map((p) => p.accountId);
      if (!canAccessConversation({ participantIds, viewerId })) throw forbidden();
      return participantIds;
    },
    async read(id, viewerId) {
      const participantIds = await this.requireMember(id, viewerId);
      const latest = await db.message.findMany({ where: { conversationId: id }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 50 });
      return { id, participantIds, messages: latest.reverse() };
    },
  };
}
