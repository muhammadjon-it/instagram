import test from 'node:test';
import assert from 'node:assert/strict';
import { createDirectHub } from '../src/realtime/direct.js';

test('[001-AC9] hub delivers to every open tab and skips duplicates', async () => {
  const got = [];
  let duplicate = false;
  const hub = createDirectHub({ send: async (message) => ({ message, participantIds: ['a', 'b'], duplicate }) });
  hub.connect({ userId: 'b', send: () => got.push('tab1') });
  const leave = hub.connect({ userId: 'b', send: () => got.push('tab2') });
  await hub.receive({ userId: 'a', conversationId: 'c', clientMessageId: 'm1', body: 'hi' });
  duplicate = true;
  await hub.receive({ userId: 'a', conversationId: 'c', clientMessageId: 'm1', body: 'hi' });
  assert.deepEqual(got, ['tab1', 'tab2']);
  duplicate = false; leave();
  await hub.receive({ userId: 'a', conversationId: 'c', clientMessageId: 'm2', body: 'hi' });
  assert.deepEqual(got, ['tab1', 'tab2', 'tab1']);
});
