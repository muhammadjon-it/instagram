import crypto from 'node:crypto';

export function createSignedMedia({ secret, now = () => Date.now() }) {
  const sign = (key, expiresAt) => crypto.createHmac('sha256', secret).update(`${key}:${expiresAt}`).digest('hex');
  return {
    issue(objectKey, ttlMs = 300_000) {
      const expiresAt = now() + ttlMs;
      return { objectKey, expiresAt, token: sign(objectKey, expiresAt) };
    },
    verify({ objectKey, expiresAt, token }) {
      if (!objectKey || !Number.isFinite(expiresAt) || expiresAt <= now() || typeof token !== 'string') return false;
      const expected = sign(objectKey, expiresAt);
      return token.length === expected.length && crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
    },
  };
}
