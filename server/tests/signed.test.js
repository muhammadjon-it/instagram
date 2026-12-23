import test from 'node:test';
import assert from 'node:assert/strict';
import { createSignedMedia } from '../src/media/signed.js';

test('[001-AC6] signed media read expires and rejects tampering', () => {
  let time = 1000;
  const signed = createSignedMedia({ secret: 'test-secret', now: () => time });
  const grant = signed.issue('private.jpg', 100);
  assert.equal(signed.verify(grant), true);
  assert.equal(signed.verify({ ...grant, objectKey: 'other.jpg' }), false);
  time = 1101;
  assert.equal(signed.verify(grant), false);
});
