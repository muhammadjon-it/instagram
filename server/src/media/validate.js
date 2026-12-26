const IMAGE = ["image/jpeg", "image/png", "image/webp"];
const VIDEO = ["video/mp4", "video/quicktime", "video/webm"];
const AUDIO = ["audio/mpeg", "audio/mp4", "audio/wav"];

// ТЗ R-017. 1 МБ = 1 000 000 байт.
export const mediaRules = {
  "post-image": { maxBytes: 20_000_000, types: IMAGE },
  "post-video": { maxBytes: 500_000_000, maxDurationMs: 600_000, types: VIDEO },
  story: {
    maxBytes: 100_000_000,
    maxDurationMs: 60_000,
    types: [...IMAGE, ...VIDEO],
  },
  reel: { maxBytes: 300_000_000, maxDurationMs: 180_000, types: VIDEO },
  // Акс ҳамчун клипи Reel (R-165)
  "reel-photo": { maxBytes: 20_000_000, types: IMAGE },
  avatar: { maxBytes: 5_000_000, types: IMAGE },
  "chat-wallpaper": { maxBytes: 20_000_000, types: IMAGE },
  audio: { maxBytes: 20_000_000, maxDurationMs: 180_000, types: AUDIO },
  // Акси худи муаллиф ба ҷойи кадр (010-AC20)
  "reel-cover": { maxBytes: 20_000_000, types: IMAGE },
  // Файли Direct (R-098)
  "message-image": { maxBytes: 20_000_000, types: IMAGE },
  "message-video": {
    maxBytes: 500_000_000,
    maxDurationMs: 600_000,
    types: VIDEO,
  },
  // Сабти микрофон дар браузер (R-100): Chrome ва Firefox WebM ё OGG, Safari MP4 медиҳанд.
  "message-voice": {
    maxBytes: 20_000_000,
    maxDurationMs: 60_000,
    types: ["audio/webm", "audio/ogg", "audio/mp4"],
  },
  // Акси якдафъаина аз камера (R-136)
  instant: { maxBytes: 20_000_000, types: IMAGE },
  sticker: { maxBytes: 5_000_000, types: ["image/png", "image/webp"] },
};

const fail = (code, field, error) => ({
  ok: false,
  code,
  fieldErrors: { [field]: error },
});

export function validateMedia(input) {
  const rule = Object.hasOwn(mediaRules, input?.kind)
    ? mediaRules[input.kind]
    : null;
  if (!rule) return fail("MEDIA_KIND_UNSUPPORTED", "kind", { code: "INVALID" });
  if (!rule.types.includes(input.mimeType))
    return fail("MEDIA_TYPE_UNSUPPORTED", "mimeType", {
      code: "INVALID",
      allowed: rule.types,
    });
  if (!Number.isInteger(input.byteSize) || input.byteSize < 1)
    return fail("MEDIA_INVALID", "byteSize", { code: "INVALID" });
  if (input.byteSize > rule.maxBytes)
    return fail("MEDIA_SIZE_LIMIT", "byteSize", {
      code: "MAX",
      limit: rule.maxBytes,
    });
  // Браузер на ҳар видеоро мехонад: бе давомнокӣ сервер онро баъди гирифтани файл худаш чен мекунад.
  const unknown =
    input.durationMs === undefined &&
    ["post-video", "message-video", "reel", "audio"].includes(input.kind);
  if (!input.mimeType.startsWith("image/") && !unknown) {
    if (!Number.isInteger(input.durationMs) || input.durationMs < 1)
      return fail("MEDIA_INVALID", "durationMs", { code: "INVALID" });
    if (input.durationMs > rule.maxDurationMs)
      return fail("MEDIA_DURATION_LIMIT", "durationMs", {
        code: "MAX",
        limit: rule.maxDurationMs,
      });
  }
  return { ok: true };
}
