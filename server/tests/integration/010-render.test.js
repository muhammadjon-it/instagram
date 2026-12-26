import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { probeMedia } from "../../src/media/probe.js";
import { renderReel } from "../../src/media/reelRender.js";
import { colorAt, loudness, startReels } from "../helpers/reels.js";

let w;
let ali;
let vali;
let broken = false;
before(async () => {
  w = await startReels({
    // broken: FFmpeg чунон ноком мешавад, ки гӯё файл вайрон аст.
    render: (options) => {
      if (broken) throw new Error("codec");
      return renderReel(options);
    },
  });
  ali = await w.person("ali");
  vali = await w.person("vali");
});
after(() => w?.close());

const near = (value, expected, delta, name) =>
  assert.ok(Math.abs(value - expected) <= delta, `${name}: ${value}`);

test("[010-AC20] [010-AC25] the server trims the video and makes the cover from the chosen frame", async () => {
  const bytes = await w.clip(["red", "blue", "lime"], { hz: 440 });
  const reel = await w.publish(ali, bytes, {
    trim: { startMs: 1000, endMs: 3000 },
    cover: { atMs: 1500 },
  });
  assert.equal(reel.state, "PUBLISHED");
  const [media] = reel.media;
  near(media.durationMs, 2000, 150, "length");
  const video = await w.save(vali, media.url, "trim.mp4");
  assert.equal(await colorAt(video, 0.3), "blue");
  assert.equal(await colorAt(video, 1.5), "lime");
  const poster = await w.save(vali, media.poster, "trim.webp");
  assert.equal(await colorAt(poster), "lime");
  const made = await probeMedia(video);
  assert.deepEqual(
    [made.mimeType, made.hasAudio, made.width, made.height],
    ["video/mp4", true, 180, 320],
  );
});

test("[010-AC20] the cover can be the author's own picture, and changes after publishing", async () => {
  const bytes = await w.clip(["red", "blue"]);
  const mediaId = await w.put(
    ali,
    "reel-cover",
    "image/png",
    await w.image("lime"),
  );
  const reel = await w.publish(ali, bytes, { cover: { mediaId } });
  const before = await w.db.media.findUnique({
    where: { id: reel.media[0].id },
  });
  const poster = await w.save(vali, reel.media[0].poster, "own.webp");
  assert.equal(await colorAt(poster), "lime");
  const size = await probeMedia(poster);
  near(size.width / size.height, 180 / 320, 0.02, "aspect of the video");

  // Файли бегона ва кадри берун аз видео рад мешавад.
  const alien = await w.put(
    vali,
    "reel-cover",
    "image/png",
    await w.image("red"),
  );
  for (const [cover, status] of [
    [{ mediaId: alien }, 403],
    [{ atMs: 9999 }, 400],
    [{ mediaId: reel.media[0].id }, 400],
  ])
    assert.equal(
      await w.status(ali, "PATCH", `/reels/${reel.id}`, { cover }),
      status,
    );
  const changed = await w.api(ali, "PATCH", `/reels/${reel.id}`, {
    cover: { atMs: 1500 },
    caption: "нав",
  });
  assert.equal(changed.caption, "нав");
  assert.notEqual(changed.media[0].poster, reel.media[0].poster);
  const next = await w.save(vali, changed.media[0].poster, "next.webp");
  assert.equal(await colorAt(next), "blue");
  await assert.rejects(w.s.storage.size(before.posterKey), { code: "ENOENT" });
  assert.equal(await w.db.media.count({ where: { id: mediaId } }), 0);
  assert.equal(
    await w.status(vali, "PATCH", `/reels/${reel.id}`, { cover: { atMs: 0 } }),
    403,
  );
});

test("[010-AC21] [010-AC25] two sounds are mixed with their own volume, from the chosen moment", async () => {
  // 1 сонияи аввали аудио 1000 Гц, баъд 3000 Гц.
  const { readFile } = await import("node:fs/promises");
  const { makeVideo } = await import("../helpers/env.js");
  const two = await readFile(
    await makeVideo(w.dir, "two.wav", [
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=1000:duration=1",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=3000:duration=2",
      "-filter_complex",
      "[0:a][1:a]concat=n=2:v=0:a=1",
    ]),
  );
  const audio = await w.addAudio(ali, two);
  const bytes = await w.clip(["red", "blue"], { hz: 440 });
  const levels = async (options, name) => {
    const reel = await w.publish(ali, bytes, {
      audio: { id: audio.id, startMs: 1000, ...options },
    });
    const file = await w.save(ali, reel.media[0].url, name);
    return {
      video: await loudness(file, 440),
      early: await loudness(file, 1000),
      late: await loudness(file, 3000),
    };
  };
  const [loud, quiet, only] = [
    await levels({}, "loud.mp4"),
    await levels({ videoVolume: 25 }, "quiet.mp4"),
    await levels({ videoVolume: 0, audioVolume: 50 }, "only.mp4"),
  ];
  assert.ok(loud.late - loud.early > 20, "starts at 1 second");
  near(loud.video - quiet.video, 12, 2, "25% is 12 dB lower");
  near(loud.late - quiet.late, 0, 2, "the other sound does not change");
  assert.ok(loud.video - only.video > 25, "the video is silent");
  near(loud.late - only.late, 6, 2, "50% is 6 dB lower");
});

test("[010-AC21] own audio: WAV up to 3 minutes, a longer one is refused", async () => {
  const init = (byteSize, durationMs) =>
    w.code(ali, "POST", "/uploads/init", {
      kind: "audio",
      mimeType: "audio/mpeg",
      byteSize,
      durationMs,
    });
  assert.equal((await init(20_000_000, 180_000))[0], 201);
  assert.deepEqual(await init(20_000_001, 180_000), [400, "MEDIA_SIZE_LIMIT"]);
  assert.deepEqual(await init(20_000_000, 180_001), [
    400,
    "MEDIA_DURATION_LIMIT",
  ]);
});

test("[010-AC25] [010-AC26] until it is ready only the owner sees it, and Retry needs no second upload", async () => {
  broken = true;
  const bytes = await w.clip(["red", "blue"], { hz: 440 });
  const reel = await w.publish(ali, bytes, {
    trim: { startMs: 0, endMs: 1000 },
  });
  assert.equal(reel.state, "FAILED");
  assert.equal(await w.status(vali, "GET", `/reels/${reel.id}`), 403);
  const { posts } = await w.api(ali, "GET", "/posts/pending");
  assert.deepEqual([posts[0].id, posts[0].kind], [reel.id, "REEL"]);
  broken = false;
  assert.equal(await w.status(vali, "POST", `/posts/${reel.id}/retry`), 403);
  await w.api(ali, "POST", `/posts/${reel.id}/retry`, undefined, 202);
  await w.s.pipeline.idle();
  const ready = await w.api(vali, "GET", `/reels/${reel.id}`);
  near(ready.media[0].durationMs, 1000, 150, "the instruction is kept");
});

test("[010-AC25] a lost sound stops publishing and says what to change", async () => {
  const sound = await w.publish(vali, await w.clip(["red"], { hz: 440 }));
  const { audio } = sound.reel;
  const mediaId = await w.put(ali, "reel", "video/mp4", await w.clip(["blue"]));
  const draft = await w.api(
    ali,
    "POST",
    "/reels",
    { mediaId, draft: true, audio: { id: audio.id } },
    201,
  );
  await w.api(vali, "POST", `/posts/${sound.id}/archive`);
  const publish = () => w.code(ali, "POST", `/reels/${draft.id}/publish`);
  assert.deepEqual(await publish(), [409, "AUDIO_UNAVAILABLE"]);
  assert.equal(
    (await w.api(ali, "GET", `/reels/${draft.id}`)).reel.audioLost,
    true,
  );
  await w.api(vali, "DELETE", `/posts/${sound.id}`);
  assert.deepEqual(await publish(), [409, "AUDIO_UNAVAILABLE"]);
  await w.api(ali, "PATCH", `/reels/${draft.id}`, { audio: null });
  assert.equal((await publish())[0], 202);
  await w.s.pipeline.idle();
  assert.equal(
    (await w.api(vali, "GET", `/reels/${draft.id}`)).state,
    "PUBLISHED",
  );
});

test("[010-AC18] a Reel from before 010 gets its cover and original sound later", async () => {
  const mediaId = await w.put(
    ali,
    "reel",
    "video/mp4",
    await w.clip(["red"], { hz: 440 }),
  );
  const old = await w.db.post.create({
    data: {
      authorId: ali.id,
      kind: "REEL",
      state: "PUBLISHED",
      publishedAt: new Date(),
      media: { connect: { id: mediaId } },
    },
  });
  await w.db.media.update({
    where: { id: mediaId },
    data: { state: "PUBLISHED", position: 0 },
  });
  await w.s.pipeline.resume();
  await w.s.pipeline.idle();
  const reel = await w.api(vali, "GET", `/reels/${old.id}`);
  assert.equal(reel.reel.audio.kind, "ORIGINAL");
  const poster = await w.save(vali, reel.media[0].poster, "old.webp");
  assert.equal(await colorAt(poster), "red");
});
