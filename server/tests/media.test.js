import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMedia } from '../src/media/validate.js';

test('[001-AC4] accepts media at limits and rejects oversized input', () => {
  assert.equal(validateMedia({ kind: 'post-image', mimeType: 'image/jpeg', byteSize: 20_000_000 }).ok, true);
  assert.equal(validateMedia({ kind: 'post-image', mimeType: 'image/jpeg', byteSize: 20_000_001 }).ok, false);
  assert.equal(validateMedia({ kind: 'reel', mimeType: 'video/mp4', byteSize: 300_000_000, durationMs: 180_000 }).ok, true);
  assert.equal(validateMedia({ kind: 'reel', mimeType: 'video/mp4', byteSize: 300_000_000, durationMs: 180_001 }).ok, false);
});

test('[001-AC4] rejects unsupported media types', () => {
  assert.equal(validateMedia({ kind: 'post-image', mimeType: 'application/pdf', byteSize: 100 }).ok, false);
});
