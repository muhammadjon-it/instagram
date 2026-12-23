import test from 'node:test';
import assert from 'node:assert/strict';
import { createDirectHub } from '../src/realtime/direct.js';

test('[001-AC9] Direct hub authorizes members and deduplicates message IDs', async () => {
  const received = [];
  const hub = createDirectHub({
    conversationMembers: async () => ['a', 'b'],
    onMessage: async (message) => message,
  });
  hub.connect({ userId: 'b', send: (event) => received.push(event) });
  const first = await hub.receive({ userId: 'a', conversationId: 'c', clientMessageId: 'm1', body: 'hi' });
  const second = await hub.receive({ userId: 'a', conversationId: 'c', clientMessageId: 'm1', body: 'hi' });
  assert.equal(first.duplicate, false);
  assert.equal(second.duplicate, true);
  assert.equal(received[0].message.clientMessageId, 'm1');
});

test('[001-AC3] Direct hub rejects strangers', async () => {
  const hub = createDirectHub({ conversationMembers: async () => ['a', 'b'], onMessage: async (x) => x });
  await assert.rejects(() => hub.receive({ userId: 'stranger', conversationId: 'c', clientMessageId: 'm1', body: 'x' }), /FORBIDDEN/);
});
