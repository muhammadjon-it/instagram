import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { startReels } from "../helpers/reels.js";

let w;
let author;
let fan;
let stranger;
before(async () => {
  w = await startReels();
  author = await w.person("clip_author", "PUBLIC");
  fan = await w.person("clip_fan", "PUBLIC");
  stranger = await w.person("clip_stranger", "PUBLIC");
  await w.follow(fan, author);
});
after(() => w.close());

const video = async (colors, options) =>
  w.put(author, "reel", "video/mp4", await w.clip(colors, options));
const photo = async (color) =>
  w.put(author, "reel-photo", "image/png", await w.image(color));
const make = async (body, status = 201) => {
  const made = await w.api(author, "POST", "/reels", body, status);
  await w.s.pipeline.idle();
  return status === 201 ? w.api(author, "GET", `/reels/${made.id}`) : made;
};

test("[022-AC1] [022-AC2] videos and a photo become one reel with order, trims, speed and transitions", async () => {
  const clips = [
    { mediaId: await video(["red", "blue"], { hz: 440 }), startMs: 1000 },
    { mediaId: await photo("lime"), endMs: 1500, transition: "BLACK" },
    {
      mediaId: await video(["red", "blue"]),
      speed: 2,
      transition: "WHITE",
    },
  ];
  const reel = await make({ clips });
  assert.equal(reel.state, "PUBLISHED");
  assert.equal(reel.media.length, 1);
  // 1 с + 1.5 с + 2 с / 2.
  assert.ok(Math.abs(reel.media[0].durationMs - 3500) < 300);
  const rows = await w.db.reelClip.findMany({
    where: { postId: reel.id },
    orderBy: { position: "asc" },
  });
  assert.deepEqual(
    rows.map((row) => [row.startMs, row.endMs, row.speed, row.transition]),
    [
      [1000, 2000, 1, "CUT"],
      [0, 1500, 1, "BLACK"],
      [0, 2000, 2, "WHITE"],
    ],
  );
});

test("[022-AC1] more than 20 clips, a foreign file, a used file and more than 3 minutes are refused", async () => {
  const id = await photo("red");
  const refuse = (clips) => w.code(author, "POST", "/reels", { clips });
  assert.deepEqual(await refuse([]), [400, "VALIDATION_FAILED"]);
  assert.deepEqual(
    await refuse(Array.from({ length: 21 }, (_, i) => ({ mediaId: `m${i}` }))),
    [400, "VALIDATION_FAILED"],
  );
  assert.deepEqual(await refuse([{ mediaId: id, speed: 5 }]), [
    400,
    "VALIDATION_FAILED",
  ]);
  const foreign = await w.put(
    stranger,
    "reel-photo",
    "image/png",
    await w.image("blue"),
  );
  assert.deepEqual(await refuse([{ mediaId: foreign }]), [403, "FORBIDDEN"]);
  const long = await video(["red"], { size: "64x112" });
  await w.db.media.update({
    where: { id: long },
    data: { durationMs: 100_000 },
  });
  assert.deepEqual(await refuse([{ mediaId: long, speed: 0.5 }]), [
    400,
    "MEDIA_DURATION_LIMIT",
  ]);
  await make({ clips: [{ mediaId: id, endMs: 1000 }], draft: true });
  assert.deepEqual(await refuse([{ mediaId: id }]), [
    409,
    "MEDIA_ALREADY_USED",
  ]);
});

test("[022-AC3] a draft keeps its clips, they can be changed before publishing, and deleting removes the files", async () => {
  const [one, two] = [await photo("red"), await photo("blue")];
  const draft = await make({
    clips: [
      { mediaId: one, endMs: 1000 },
      { mediaId: two, endMs: 1000 },
    ],
    draft: true,
  });
  assert.deepEqual(
    draft.edit.clips.map((clip) => clip.mediaId),
    [one, two],
  );
  assert.equal((await w.fetch(author, `/api/media/${one}`)).status, 200);
  assert.equal((await w.fetch(stranger, `/api/media/${one}`)).status, 403);
  await w.api(author, "PATCH", `/reels/${draft.id}`, {
    clips: [
      { mediaId: two, endMs: 1500 },
      { mediaId: one, endMs: 1000 },
    ],
  });
  await w.api(author, "POST", `/reels/${draft.id}/publish`, {}, 202);
  await w.s.pipeline.idle();
  const reel = await w.api(author, "GET", `/reels/${draft.id}`);
  assert.equal(reel.state, "PUBLISHED");
  assert.ok(Math.abs(reel.media[0].durationMs - 2500) < 300);
  await w.api(author, "DELETE", `/posts/${draft.id}`);
  assert.equal(
    await w.db.media.count({ where: { id: { in: [one, two] } } }),
    0,
  );
});

test("[022-AC5] [022-AC6] SRT and VTT become subtitles, a bad file names its line", async () => {
  const read = (text) => w.api(author, "POST", "/reels/subtitles", { text });
  const srt =
    "1\r\n00:00:01,000 --> 00:00:02,500\r\nСалом\r\nҷаҳон\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\n<i>Хайр</i>\r\n";
  const { subtitles } = await read(srt);
  assert.deepEqual(subtitles, [
    { startMs: 1000, endMs: 2500, text: "Салом\nҷаҳон" },
    { startMs: 3000, endMs: 4000, text: "Хайр" },
  ]);
  assert.equal(
    (await read("WEBVTT\n\n00:01.000 --> 00:02.000 align:start\nHi")).subtitles
      .length,
    1,
  );
  const bad = await w.s.call(author.id, "POST", "/api/reels/subtitles", {
    text: "1\n00:00:01,000 --> 00:00:02,000\nok\n\n2\n00:00:0x --> 00:00:09,000\nbad",
  });
  assert.equal(bad.status, 400);
  assert.deepEqual(bad.body.fieldErrors.subtitles, { code: "LINE", line: 6 });

  const reel = await w.reel(author);
  await w.api(author, "PATCH", `/reels/${reel.id}`, { subtitles });
  const seen = await w.api(stranger, "GET", `/reels/${reel.id}/subtitles`);
  assert.deepEqual(seen.subtitles, subtitles);
  const [shown] = (await w.api(stranger, "GET", "/reels?tab=for-you")).reels;
  assert.equal(typeof shown.reel.hasSubtitles, "boolean");
  assert.equal(
    await w.status(stranger, "PATCH", `/reels/${reel.id}`, { subtitles: [] }),
    403,
  );
});

test("[022-AC8] [022-AC9] a template gives lengths and audio but no video, and the author can forbid it", async () => {
  const reel = await make({
    clips: [
      { mediaId: await video(["red", "blue"], { hz: 300 }), speed: 2 },
      { mediaId: await photo("lime"), endMs: 1500, transition: "WHITE" },
    ],
  });
  const template = await w.api(stranger, "GET", `/reels/${reel.id}/template`);
  assert.deepEqual(template.slots, [
    { lengthMs: 1000, transition: "CUT" },
    { lengthMs: 1500, transition: "WHITE" },
  ]);
  assert.equal(template.audio.kind, "ORIGINAL");
  assert.deepEqual(Object.keys(template).toSorted(), [
    "audio",
    "audioStartMs",
    "id",
    "slots",
    "username",
  ]);
  await w.api(author, "PATCH", `/reels/${reel.id}`, { allowTemplate: false });
  assert.deepEqual(
    await w.code(stranger, "GET", `/reels/${reel.id}/template`),
    [409, "TEMPLATE_UNAVAILABLE"],
  );
});

test("[022-AC11] a trial reel is hidden from followers and the profile until the author opens it", async () => {
  const reel = await w.reel(author, { trial: true });
  const profile = async (who) =>
    (await w.api(who, "GET", `/profiles/${author.id}/content/reels`)).items.map(
      (item) => item.id,
    );
  assert.equal(await w.status(stranger, "GET", `/posts/${reel.id}`), 200);
  assert.equal(await w.status(fan, "GET", `/posts/${reel.id}`), 403);
  assert.ok(!(await profile(stranger)).includes(reel.id));
  assert.ok((await profile(author)).includes(reel.id));
  await w.api(stranger, "POST", `/reels/${reel.id}/views`, {}, 201);
  const own = await w.api(author, "GET", `/reels/${reel.id}`);
  assert.equal(own.reel.trial.views, 1);
  assert.equal(own.reel.trial.people, 1);
  assert.equal(
    (await w.api(stranger, "GET", `/reels/${reel.id}`)).reel.trial,
    null,
  );
  assert.equal(await w.status(stranger, "POST", `/reels/${reel.id}/open`), 403);
  await w.api(author, "POST", `/reels/${reel.id}/open`);
  assert.equal(await w.status(fan, "GET", `/posts/${reel.id}`), 200);
  assert.ok((await profile(stranger)).includes(reel.id));
});

test("[022-AC12] a trial reel needs a public account", async () => {
  const hidden = await w.person("clip_private", "PRIVATE");
  const mediaId = await w.put(
    hidden,
    "reel",
    "video/mp4",
    await w.clip(["red"]),
  );
  assert.deepEqual(
    await w.code(hidden, "POST", "/reels", { mediaId, trial: true }),
    [409, "TRIAL_PUBLIC_ONLY"],
  );
});
