import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { probeMedia } from "../../src/media/probe.js";
import { loudness, startReels } from "../helpers/reels.js";

let w;
let ali;
let vali;
let clip;
before(async () => {
  w = await startReels();
  ali = await w.person("ali");
  vali = await w.person("vali");
  clip = await w.clip(["red", "blue"], { hz: 440 });
});
after(() => w?.close());

const ids = (rows) => rows.map((row) => row.id);

test("[010-AC16] [010-AC18] a Reel without chosen audio has its own sound with a page and a list", async () => {
  const first = await w.publish(ali, clip);
  const { audio } = first.reel;
  assert.deepEqual(
    [audio.kind, audio.title, audio.owner.username],
    ["ORIGINAL", null, "ali"],
  );
  const sound = await w.save(vali, audio.url, "sound.m4a");
  const made = await probeMedia(sound);
  assert.equal(made.mimeType, "audio/mp4");
  assert.ok((await loudness(sound, 440)) > -30);

  const second = await w.publish(vali, await w.clip(["lime"]), {
    audio: { id: audio.id },
  });
  assert.equal(second.reel.audio.id, audio.id);
  const video = await w.save(ali, second.media[0].url, "used.mp4");
  assert.ok((await loudness(video, 440)) > -30, "the sound is in the video");
  const page = await w.api(vali, "GET", `/audio/${audio.id}`);
  assert.deepEqual([page.reelCount, page.saved], [2, false]);
  assert.deepEqual(
    ids((await w.api(vali, "GET", `/audio/${audio.id}/reels`)).reels),
    [second.id, first.id],
  );
  // Видеои бесадо садои аслӣ надорад.
  const silent = await w.publish(ali, await w.clip(["red"]));
  assert.deepEqual([silent.reel.audio, silent.reel.audioLost], [null, false]);
});

test("[010-AC18] others lose the original sound with its Reel, published Reels stay", async () => {
  const source = await w.publish(ali, clip);
  const { audio } = source.reel;
  const used = await w.publish(vali, await w.clip(["lime"]), {
    audio: { id: audio.id },
  });
  await w.api(vali, "PUT", `/audio/${audio.id}/save`);
  await w.api(ali, "POST", `/posts/${source.id}/archive`);
  assert.equal(await w.status(vali, "GET", `/audio/${audio.id}`), 403);
  assert.equal((await w.fetch(vali, audio.url)).status, 403);
  assert.equal(await w.status(ali, "GET", `/audio/${audio.id}`), 200);
  const mediaId = await w.put(vali, "reel", "video/mp4", clip);
  assert.deepEqual(
    await w.code(vali, "POST", "/reels", { mediaId, audio: { id: audio.id } }),
    [409, "AUDIO_UNAVAILABLE"],
  );
  const { items } = await w.api(vali, "GET", "/audio/saved");
  assert.deepEqual(items, [{ id: audio.id, audio: null }]);
  const still = await w.api(ali, "GET", `/reels/${used.id}`);
  assert.equal(still.state, "PUBLISHED");
  await w.api(ali, "DELETE", `/posts/${source.id}`);
  const seen = await w.api(vali, "GET", `/reels/${used.id}`);
  assert.deepEqual([seen.reel.audio, seen.reel.audioLost], [null, true]);
  assert.equal((await w.fetch(ali, seen.media[0].url)).status, 200);
});

test("[010-AC17] Save Audio adds to the saved list and removes from it, privately", async () => {
  const { reel } = await w.publish(ali, clip);
  const { id } = reel.audio;
  await w.api(vali, "PUT", `/audio/${id}/save`);
  await w.api(vali, "PUT", `/audio/${id}/save`);
  const mine = async (who) =>
    (await w.api(who, "GET", "/audio/saved")).items.map((item) => item.id);
  assert.deepEqual(await mine(vali), [id]);
  assert.deepEqual(await mine(ali), []);
  assert.equal((await w.api(vali, "GET", `/audio/${id}`)).saved, true);
  await w.api(vali, "DELETE", `/audio/${id}/save`);
  assert.deepEqual(await mine(vali), []);
});

test("[010-AC21] [010-AC16] an uploaded sound belongs to its owner until a Reel with it is published", async () => {
  const mediaId = await w.put(ali, "audio", "audio/wav", await w.tone(700, 2));
  assert.equal(
    await w.status(ali, "POST", "/audio", { mediaId, title: "  " }),
    400,
  );
  assert.equal(
    await w.status(vali, "POST", "/audio", { mediaId, title: "x" }),
    403,
  );
  const audio = await w.api(
    ali,
    "POST",
    "/audio",
    { mediaId, title: "Суруди ман" },
    201,
  );
  // Пеш аз анҷоми коркард соҳибаш онро дар Create мешунавад.
  assert.equal((await w.fetch(ali, audio.url)).status, 200);
  await w.s.pipeline.idle();
  assert.equal(
    await w.status(ali, "POST", "/audio", { mediaId, title: "Боз" }),
    409,
  );
  assert.equal(await w.status(vali, "GET", `/audio/${audio.id}`), 403);
  assert.equal((await w.fetch(vali, audio.url)).status, 403);
  await w.publish(ali, clip, { audio: { id: audio.id } });
  const page = await w.api(vali, "GET", `/audio/${audio.id}`);
  assert.deepEqual(
    [page.kind, page.title, page.reelCount],
    ["UPLOAD", "Суруди ман", 1],
  );
  assert.equal((await w.fetch(vali, audio.url)).status, 200);
});
