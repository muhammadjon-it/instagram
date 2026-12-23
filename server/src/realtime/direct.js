import { canAccessConversation } from '../auth/permissions.js';

export function createDirectHub({ conversationMembers, onMessage }) {
  const clients = new Map();
  const seen = new Set();
  return {
    connect({ userId, send }) { clients.set(userId, send); return () => clients.delete(userId); },
    async receive({ userId, conversationId, clientMessageId, body }) {
      const participantIds = await conversationMembers(conversationId);
      if (!canAccessConversation({ participantIds, viewerId: userId })) throw new Error('FORBIDDEN');
      const key = `${conversationId}:${userId}:${clientMessageId}`;
      if (seen.has(key)) return { duplicate: true, clientMessageId };
      seen.add(key);
      const message = await onMessage({ conversationId, senderId: userId, clientMessageId, body });
      for (const memberId of participantIds) clients.get(memberId)?.({ type: 'message.created', message });
      return { duplicate: false, message };
    },
  };
}
