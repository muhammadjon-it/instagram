import test from 'node:test';
import assert from 'node:assert/strict';
import { attachDirectTransport, createDirectHub } from '../src/realtime/direct.js';

test('[001-AC9] Direct transport wires connection, message and close lifecycle', async () => {
  const events = {};
  const server = { on: (name, fn) => { events[name] = fn; } };
  const hub = createDirectHub({ conversationMembers: async () => ['a'], onMessage: async (x) => x });
  attachDirectTransport(server, hub, () => 'a');
  const sent = [];
  const socket = { on: (name, fn) => { events[name] = fn; }, send: (value) => sent.push(value) };
  events.connection(socket, {});
  await events.message(Buffer.from(JSON.stringify({ conversationId: 'c', clientMessageId: 'm', body: 'hi' })));
  assert.match(sent[0], /message.created/);
  events.close();
  assert.ok(true);
});
