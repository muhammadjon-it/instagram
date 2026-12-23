const limits = {
  'post-image': { maxBytes: 20_000_000, types: ['image/jpeg', 'image/png', 'image/webp'] },
  'post-video': { maxBytes: 500_000_000, maxDurationMs: 600_000, types: ['video/mp4', 'video/webm'] },
  story: { maxBytes: 100_000_000, maxDurationMs: 60_000, types: ['image/jpeg', 'image/png', 'video/mp4', 'video/webm'] },
  reel: { maxBytes: 300_000_000, maxDurationMs: 180_000, types: ['video/mp4', 'video/webm'] },
  avatar: { maxBytes: 5_000_000, types: ['image/jpeg', 'image/png', 'image/webp'] },
};

export function validateMedia(input) {
  const rule = limits[input.kind];
  if (!rule) return { ok: false, code: 'MEDIA_KIND_UNSUPPORTED' };
  if (!rule.types.includes(input.mimeType)) return { ok: false, code: 'MEDIA_TYPE_UNSUPPORTED' };
  if (!Number.isInteger(input.byteSize) || input.byteSize > rule.maxBytes) return { ok: false, code: 'MEDIA_SIZE_LIMIT' };
  if (rule.maxDurationMs && (!Number.isInteger(input.durationMs) || input.durationMs > rule.maxDurationMs)) return { ok: false, code: 'MEDIA_DURATION_LIMIT' };
  return { ok: true };
}
