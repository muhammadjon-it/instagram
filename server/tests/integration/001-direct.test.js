import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { startStack, makeAccount } from '../helpers/env.js';

let s; let ali; let vali; let sami; let c;
before(async () => {
  s = await startStack();
  [ali, vali, sami] = await Promise.all(['ws_ali', 'ws_vali', 'ws_sami'].map((n) => makeAccount(s.db, n)));
  c = await s.services.conversations.create([ali.id, vali.id]);
});
after(() => s?.close());

async function connect(user) {
  const ws = new WebSocket(`ws://127.0.0.1:${s.port}/ws`, { headers: user ? { 'x-test-user': user } : {} });
  const queue = []; const waiting = [];
  ws.on('message', (raw) => { const e = JSON.parse(raw); (waiting.shift() ?? ((x) => queue.push(x)))(e); });
  await once(ws, 'open');
  return { ws, queue, next: () => queue.length ? Promise.resolve(queue.shift()) : new Promise((r) => waiting.push(r)), send: (o) => ws.send(JSON.stringify(o)) };
}

test('[001-AC3] WebSocket without a session is refused', async () => {
  await assert.rejects(connect(null), /401/);
});

test('[001-AC9] resend after a lost connection keeps one message and delivers it once', async () => {
  const b = await connect(vali.id); const a1 = await connect(ali.id);
  const message = { conversationId: c.id, clientMessageId: 'ws-1', body: 'салом' };
  a1.send(message);
  assert.equal((await b.next()).type, 'direct.message.created');
  a1.ws.terminate();
  const a2 = await connect(ali.id);
  a2.send(message);
  const ack = await a2.next();
  assert.deepEqual([ack.type, ack.duplicate, ack.message.clientMessageId], ['direct.message.ack', true, 'ws-1']);
  assert.equal(await s.db.message.count({ where: { conversationId: c.id, clientMessageId: 'ws-1' } }), 1);
  await s.call(ali.id, 'POST', '/api/messages', { conversationId: c.id, clientMessageId: 'rest-1', body: 'аз REST' });
  assert.equal((await b.next()).message.clientMessageId, 'rest-1', 'такрори ws-1 ба қабулкунанда нарафт');
  a2.ws.close(); b.ws.close();
});

test('[001-AC3] [001-AC11] stranger gets an error event and the socket stays open', async () => {
  const x = await connect(sami.id);
  x.send({ conversationId: c.id, clientMessageId: 'bad', body: 'x' });
  const e = await x.next();
  assert.deepEqual([e.type, e.clientMessageId, e.error.code], ['error', 'bad', 'FORBIDDEN']);
  x.ws.send('not json');
  assert.equal((await x.next()).error.code, 'INVALID_JSON');
  assert.equal(x.ws.readyState, WebSocket.OPEN);
  x.ws.close();
});
