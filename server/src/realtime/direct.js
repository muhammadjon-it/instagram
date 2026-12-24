import { WebSocketServer } from 'ws';
import { appError, errorBody, toAppError } from '../http/errors.js';

// Як корбар метавонад чанд пайваст (таб ё дастгоҳ) дошта бошад.
export function createDirectHub({ send }) {
  const clients = new Map();
  return {
    connect({ userId, send: push }) {
      if (!clients.has(userId)) clients.set(userId, new Set());
      clients.get(userId).add(push);
      return () => {
        clients.get(userId)?.delete(push);
        if (!clients.get(userId)?.size) clients.delete(userId);
      };
    },
    deliver({ message, participantIds, duplicate }) {
      if (duplicate) return;
      for (const id of participantIds) for (const push of clients.get(id) ?? []) push({ type: 'direct.message.created', message });
    },
    async receive({ userId, conversationId, clientMessageId, body, mediaId }) {
      const sent = await send({ conversationId, senderId: userId, clientMessageId, body, mediaId });
      this.deliver(sent);
      return { duplicate: sent.duplicate, message: sent.message };
    },
  };
}

export function attachDirectTransport({ server, hub, authenticate, logger }) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  server.on('upgrade', async (request, socket, head) => {
    const ignore = () => {};
    socket.on('error', ignore);
    const refuse = (status) => { socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); };
    try {
      if (request.url.split('?')[0] !== '/ws') return refuse('404 Not Found');
      const userId = await authenticate(request.headers);
      if (!userId) return refuse('401 Unauthorized');
      socket.off('error', ignore);
      wss.handleUpgrade(request, socket, head, (ws) => serve(ws, userId));
    } catch (error) {
      logger.error('ws.upgrade_failed', { errorName: error.name, errorCode: error.code });
      refuse('503 Service Unavailable');
    }
  });

  function serve(ws, userId) {
    const push = (event) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(event)); };
    const disconnect = hub.connect({ userId, send: push });
    ws.on('error', (error) => logger.error('ws.error', { errorCode: error.code }));
    ws.on('close', disconnect);
    ws.on('message', async (raw) => {
      let clientMessageId;
      try {
        let data;
        try { data = JSON.parse(raw.toString()); } catch { throw appError(400, 'INVALID_JSON'); }
        if (!data || typeof data !== 'object') throw appError(400, 'INVALID_JSON');
        clientMessageId = data.clientMessageId;
        const { message, duplicate } = await hub.receive({ userId, conversationId: data.conversationId, clientMessageId, body: data.body, mediaId: data.mediaId });
        push({ type: 'direct.message.ack', clientMessageId, duplicate, message });
      } catch (error) {
        const known = toAppError(error);
        const body = errorBody(known);
        if (known.statusCode >= 500) logger.error('ws.message_failed', { requestId: body.requestId, code: known.code, errorName: error.name });
        push({ type: 'error', clientMessageId, error: body });
      }
    });
  }

  return { close() { for (const ws of wss.clients) ws.terminate(); wss.close(); } };
}
