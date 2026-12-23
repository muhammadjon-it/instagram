import test from 'node:test';
import assert from 'node:assert/strict';
import { createAccountService } from '../src/services/account.js';
import { createFollowService } from '../src/services/follow.js';
import { createMessageService } from '../src/services/message.js';

test('[001-AC1] account service creates account with profile', async () => {
  const db = { account: { create: async ({ data }) => ({ id: 'a1', ...data }) } };
  const result = await createAccountService(db).create({ username: 'm', email: 'm@x', passwordHash: 'hash' });
  assert.equal(result.profile.create.language, 'tg');
});

test('[001-AC8] private follow starts pending and public follow accepted', async () => {
  const calls = [];
  const db = { follow: { upsert: async (args) => (calls.push(args), args.data.create) } };
  const service = createFollowService(db);
  assert.equal((await service.request('a', 'b', true)).status, 'PENDING');
  assert.equal((await service.request('a', 'c', false)).status, 'ACCEPTED');
  assert.equal(calls.length, 2);
});

test('[001-AC9] message service deduplicates by client message id', async () => {
  const db = { message: { upsert: async ({ where }) => where.conversationId_senderId_clientMessageId } };
  const result = await createMessageService(db).send('c', 'a', 'client-1', 'hello');
  assert.equal(result.clientMessageId, 'client-1');
});
