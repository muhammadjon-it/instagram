import test from 'node:test';
import assert from 'node:assert/strict';
import { createSafeLogger } from '../src/http/logger.js';

test('[001-AC10] safe logger redacts credentials', () => {
  const lines = [];
  createSafeLogger((line) => lines.push(line)).info('login', { password: 'secret', token: 'abc', username: 'm' });
  assert.match(lines[0], /\[REDACTED\]/);
  assert.doesNotMatch(lines[0], /secret|abc/);
});
