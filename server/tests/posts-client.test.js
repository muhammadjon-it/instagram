import test from "node:test";
import assert from "node:assert/strict";
import {
  countCharacters,
  splitCaption,
} from "../../client/src/features/posts/captionText.ts";
import {
  cropArea,
  moveCrop,
  originalAspect,
} from "../../client/src/features/posts/create/crop.ts";
import { formatAgo } from "../../client/src/shared/i18n/dates.ts";
import { cropBox } from "../src/media/crop.js";
import {
  countCharacters as serverCount,
  readCaption,
} from "../src/services/caption.js";

test("[004-AC6] the browser and the server count characters alike", () => {
  for (const text of ["", "салом", "👨‍👩‍👧🇹🇯é", "як\nду"])
    assert.equal(countCharacters(text), serverCount(text));
  assert.equal(countCharacters("👨‍👩‍👧"), 1);
});

test("[004-AC6] 2200 of the longest emoji are accepted, one more is not", () => {
  const kiss = "👩🏽‍❤️‍💋‍👨🏽";
  assert.equal(countCharacters(kiss.repeat(2200)), 2200);
  assert.equal(readCaption(kiss.repeat(2200)), kiss.repeat(2200));
  assert.throws(() => readCaption(kiss.repeat(2201)));
});

test("[004-AC26] names and hashtags become links, the rest stays text", () => {
  assert.deepEqual(splitCaption("Салом @Ali.01. #Душанбе2026! a@b.tj"), [
    { text: "Салом " },
    { text: "@Ali.01", href: "/ali.01" },
    { text: ". " },
    {
      text: "#Душанбе2026",
      href: `/tags/${encodeURIComponent("душанбе2026")}`,
    },
    { text: "! a@b.tj" },
  ]);
  assert.deepEqual(splitCaption("<b>x</b>"), [{ text: "<b>x</b>" }]);
});

test("[004-AC23] time is relative in three languages", () => {
  const now = new Date(2026, 11, 24, 12);
  const at = (minutes, locale) =>
    formatAgo(new Date(now - minutes * 60_000), locale, now);
  assert.deepEqual(
    [0, 5, 180, 2880].map((m) => at(m, "tg")),
    ["ҳозир", "5 дақиқа", "3 соат", "2 рӯз"],
  );
  assert.deepEqual(
    [0, 5, 180, 2880].map((m) => at(m, "ru")),
    ["только что", "5 мин.", "3 ч.", "2 дн."],
  );
  assert.deepEqual(
    [0, 5, 180, 2880].map((m) => at(m, "en")),
    ["now", "5m", "3h", "2d"],
  );
  assert.equal(at(60 * 24 * 7, "en"), "December 17, 2026");
});

test("[004-AC5] preview and server cut the same part", () => {
  const size = { width: 1200, height: 900 };
  for (const aspect of [0.8, 1, 16 / 9, 1.91])
    for (const crop of [
      { x: 0, y: 1, zoom: 1 },
      { x: 0.3, y: 0.7, zoom: 2.35 },
    ]) {
      const client = cropArea(size, aspect, crop);
      const server = cropBox(size, { aspect, ...crop });
      for (const key of ["left", "top", "width", "height"])
        assert.ok(Math.abs(client[key] - server[key]) <= 1, key);
    }
  const moved = moveCrop(size, 1, { x: 0.5, y: 0.5, zoom: 2 }, 0.1, -9);
  assert.ok(moved.x < 0.5);
  assert.equal(moved.y, 1);
});

test("[004-AC5] Original is the ratio the preview shows, also when the first file has no preview", () => {
  const photo = { width: 300, height: 200 };
  assert.equal(originalAspect([photo, null]), 1.5);
  assert.equal(originalAspect([null, photo]), 1.5);
  assert.equal(originalAspect([{ width: 100, height: 400 }]), 0.8);
  assert.equal(originalAspect([null]), undefined);
});
