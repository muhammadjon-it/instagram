import test from "node:test";
import assert from "node:assert/strict";
import { validateMedia, mediaRules } from "../src/media/validate.js";

// Ҷадвали R-017: ба ҳад баробар қабул, як байт ё як сония бештар рад.
const table = [
  ["post-image", "image/jpeg", 20_000_000],
  ["post-video", "video/mp4", 500_000_000, 600_000],
  ["story", "video/mp4", 100_000_000, 60_000],
  ["reel", "video/quicktime", 300_000_000, 180_000],
  ["reel-cover", "image/png", 20_000_000],
  ["avatar", "image/png", 5_000_000],
  ["audio", "audio/mpeg", 20_000_000, 180_000],
  ["sticker", "image/webp", 5_000_000],
  ["message-image", "image/jpeg", 20_000_000],
  ["message-video", "video/mp4", 500_000_000, 600_000],
  ["message-voice", "audio/webm", 20_000_000, 60_000],
];

test("[001-AC4] every kind accepts its limit and rejects one step more", () => {
  assert.deepEqual(
    table.map(([kind]) => kind).sort(),
    Object.keys(mediaRules).sort(),
  );
  for (const [kind, mimeType, byteSize, durationMs] of table) {
    assert.equal(
      validateMedia({ kind, mimeType, byteSize, durationMs }).ok,
      true,
      kind,
    );
    assert.equal(
      validateMedia({ kind, mimeType, byteSize: byteSize + 1, durationMs })
        .code,
      "MEDIA_SIZE_LIMIT",
      kind,
    );
    if (durationMs)
      assert.equal(
        validateMedia({ kind, mimeType, byteSize, durationMs: durationMs + 1 })
          .code,
        "MEDIA_DURATION_LIMIT",
        kind,
      );
  }
});

test("[001-AC4] story photo needs no duration, a video does", () => {
  assert.equal(
    validateMedia({ kind: "story", mimeType: "image/jpeg", byteSize: 10 }).ok,
    true,
  );
  assert.equal(
    validateMedia({ kind: "story", mimeType: "video/mp4", byteSize: 10 }).ok,
    false,
  );
});

test("[001-AC4] unsupported types, kinds and empty files are rejected", () => {
  assert.equal(
    validateMedia({
      kind: "post-image",
      mimeType: "application/pdf",
      byteSize: 100,
    }).code,
    "MEDIA_TYPE_UNSUPPORTED",
  );
  assert.equal(
    validateMedia({ kind: "constructor", mimeType: "image/png", byteSize: 100 })
      .code,
    "MEDIA_KIND_UNSUPPORTED",
  );
  assert.equal(
    validateMedia({ kind: "avatar", mimeType: "image/png", byteSize: 0 }).ok,
    false,
  );
  assert.equal(validateMedia(undefined).ok, false);
});
