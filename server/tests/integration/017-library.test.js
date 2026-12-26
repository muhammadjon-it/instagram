import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { libraryPath } from "../../src/media/library.js";
import { startReels } from "../helpers/reels.js";

let w;
let ali;
let vali;
let seeded;
before(async () => {
  w = await startReels();
  ali = await w.person("ali");
  vali = await w.person("vali");
  const sql = await readFile("prisma/seed.sql", "utf8");
  const insert = sql.match(
    /INSERT INTO "Audio"[\s\S]*?ON CONFLICT DO NOTHING;/,
  );
  await w.db.$executeRawUnsafe(insert[0]);
  seeded = await w.db.audio.findMany({ where: { kind: "LIBRARY" } });
});
after(() => w?.close());

test("[017-AC10] the library holds only our own tracks, each with its file", async () => {
  assert.ok(seeded.length >= 6);
  for (const row of seeded) {
    assert.equal(row.ownerId, null);
    assert.equal(row.mediaId, null);
    assert.ok(existsSync(libraryPath(row.file)), row.file);
    assert.ok(row.durationMs > 0);
  }
});

test("[017-AC11] the list gives library tracks and only one's own uploads, searched by name", async () => {
  const media = await w.db.media.create({
    data: {
      ownerId: vali.id,
      kind: "audio",
      mimeType: "audio/mp4",
      byteSize: 1,
      objectKey: "vali-track",
      durationMs: 5000,
      state: "PUBLISHED",
    },
  });
  await w.db.audio.create({
    data: {
      kind: "UPLOAD",
      title: "Борони vali",
      ownerId: vali.id,
      mediaId: media.id,
    },
  });
  const all = await w.api(ali, "GET", "/audio");
  assert.equal(all.library.length, seeded.length);
  assert.deepEqual(all.own, []);
  assert.equal(all.library[0].owner, null);
  assert.match(all.library[0].url, /^\/library\/\w+\.m4a$/);
  const found = await w.api(
    vali,
    "GET",
    `/audio?q=${encodeURIComponent("борон")}`,
  );
  assert.deepEqual(
    found.library.map((a) => a.title),
    ["Борон"],
  );
  assert.deepEqual(
    found.own.map((a) => a.title),
    ["Борони vali"],
  );
  const one = await w.api(ali, "GET", "/audio/library_rain");
  assert.equal(one.durationMs, 60000);
});
