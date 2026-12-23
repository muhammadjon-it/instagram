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

export function attachDirectTransport(server, hub, authenticate) {
  server.on('connection', (socket, request) => {
    const userId = authenticate(request);
    if (!userId) return socket.close?.(1008, 'unauthorized');
    const disconnect = hub.connect({ userId, send: (event) => socket.send(JSON.stringify(event)) });
    socket.on('message', async (raw) => {
      try {
        const payload = JSON.parse(raw.toString());
        await hub.receive({ userId, ...payload });
      } catch { socket.close?.(1008, 'invalid message'); }
    });
    socket.on('close', disconnect);
  });
  return server;
}
