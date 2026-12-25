import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startReels } from "../helpers/reels.js";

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

const upload = (who = ali) => w.put(who, "reel", "video/mp4", clip);

test("[010-AC19] a video up to 300 MB and 3 minutes is accepted, more is refused with the limit", async () => {
  const init = (byteSize, durationMs) =>
    w.s.call(ali.id, "POST", "/api/uploads/init", {
      kind: "reel",
      mimeType: "video/quicktime",
      byteSize,
      durationMs,
    });
  assert.equal((await init(300_000_000, 180_000)).status, 201);
  assert.equal(
    (await init(300_000_000)).status,
    201,
    "length is checked later",
  );
  const big = await init(300_000_001, 180_000);
  assert.deepEqual(
    [big.status, big.body.code, big.body.fieldErrors.byteSize.limit],
    [400, "MEDIA_SIZE_LIMIT", 300_000_000],
  );
  const long = await init(1000, 180_001);
  assert.deepEqual(
    [long.status, long.body.code, long.body.fieldErrors.durationMs.limit],
    [400, "MEDIA_DURATION_LIMIT", 180_000],
  );
});

test("[010-AC22] caption, topics and choices are kept; wrong values create nothing", async () => {
  const mediaId = await upload();
  const before = await w.db.post.count();
  for (const [bad, field] of [
    [{ caption: "x".repeat(2201) }, "caption"],
    [{ topics: ["FOOD", "ART", "CARS", "MUSIC"] }, "topics"],
    [{ topics: ["WEATHER"] }, "topics"],
    [{ topics: ["FOOD", "FOOD"] }, "topics"],
    [{ allowRemix: "yes" }, "allowRemix"],
    [{ trim: { startMs: 0, endMs: 999 } }, "trim"],
    [{ trim: { startMs: 500, endMs: 9000 } }, "trim"],
    [{ cover: { atMs: 9000 } }, "cover"],
    [{ audio: { videoVolume: 101 } }, "audio"],
  ]) {
    const res = await w.s.call(ali.id, "POST", "/api/reels", {
      mediaId,
      ...bad,
    });
    assert.equal(res.status, 400, JSON.stringify(bad));
    assert.ok(res.body.fieldErrors[field], JSON.stringify(res.body));
  }
  assert.equal(await w.status(vali, "POST", "/reels", { mediaId }), 403);
  assert.equal(await w.db.post.count(), before);
  const reel = await w.api(
    ali,
    "POST",
    "/reels",
    {
      mediaId,
      caption: "Салом @vali #сафар",
      topics: ["FOOD", "TRAVEL", "ART"],
      commentsOff: true,
      allowDownload: true,
      allowRemix: false,
      inFeed: false,
    },
    201,
  );
  await w.s.pipeline.idle();
  const seen = await w.api(vali, "GET", `/reels/${reel.id}`);
  assert.deepEqual(
    [seen.kind, seen.caption, seen.commentsOff, seen.reel.topics.toSorted()],
    ["REEL", "Салом @vali #сафар", true, ["ART", "FOOD", "TRAVEL"]],
  );
  assert.deepEqual(
    [seen.reel.canDownload, seen.reel.canRemix, seen.reel.inFeed],
    [true, false, false],
  );
  assert.equal(seen.edit, undefined);
  const { notifications } = await w.api(vali, "GET", "/notifications");
  assert.deepEqual(
    notifications.map((row) => [row.kind, row.post.id]),
    [["MENTION", reel.id]],
  );
  assert.equal(await w.status(ali, "POST", "/reels", { mediaId }), 409);
});

test("[010-AC24] a draft is seen and opened only by its owner, then edited, published or deleted", async () => {
  const mediaId = await upload();
  const draft = await w.api(
    ali,
    "POST",
    "/reels",
    { mediaId, caption: "нотамом @vali", draft: true, topics: ["FOOD"] },
    201,
  );
  assert.equal(draft.state, "DRAFT");
  // Файл ба навбат намеравад, ҳатто агар касе complete фиристад.
  await w.s.call(ali.id, "POST", `/api/uploads/${mediaId}/complete`);
  await w.s.pipeline.resume();
  await w.s.pipeline.idle();
  const open = await w.api(ali, "GET", `/reels/${draft.id}`);
  assert.deepEqual(
    [open.state, open.edit.trim, open.edit.cover.atMs],
    ["DRAFT", { startMs: 0, endMs: open.media[0].durationMs }, 0],
  );
  assert.equal((await w.fetch(ali, `/api/media/${mediaId}`)).status, 200);
  assert.equal((await w.fetch(vali, `/api/media/${mediaId}`)).status, 403);
  assert.equal(await w.status(vali, "GET", `/reels/${draft.id}`), 403);
  assert.equal(await w.status(vali, "POST", `/reels/${draft.id}/publish`), 403);
  // Дар ҳеҷ рӯйхат ва шумора нест, амал низ намегирад.
  const profile = await w.api(ali, "GET", `/profiles/${ali.id}`);
  assert.equal(
    profile.counts.posts,
    await w.db.post.count({ where: { authorId: ali.id, state: "PUBLISHED" } }),
  );
  for (const [url, list] of [
    [`/profiles/${ali.id}/content/reels`, "items"],
    ["/posts/pending", "posts"],
    ["/posts/archived", "posts"],
  ])
    assert.ok(
      !(await w.api(ali, "GET", url))[list].some(({ id }) => id === draft.id),
      url,
    );
  assert.equal(await w.status(ali, "GET", `/posts/${draft.id}`), 403);
  assert.equal(
    await w.status(ali, "POST", "/likes", { postId: draft.id }),
    403,
  );
  const { reels } = await w.api(ali, "GET", "/reels/drafts");
  assert.deepEqual(
    reels.map(({ id }) => id),
    [draft.id],
  );
  assert.deepEqual((await w.api(vali, "GET", "/reels/drafts")).reels, []);

  await w.api(ali, "PATCH", `/reels/${draft.id}`, {
    caption: "тайёр",
    trim: { startMs: 500, endMs: 1800 },
    topics: ["ART"],
  });
  await w.api(ali, "POST", `/reels/${draft.id}/publish`, undefined, 202);
  await w.s.pipeline.idle();
  const ready = await w.api(vali, "GET", `/reels/${draft.id}`);
  assert.deepEqual(
    [ready.state, ready.caption, ready.reel.topics],
    ["PUBLISHED", "тайёр", ["ART"]],
  );
  assert.ok(Math.abs(ready.media[0].durationMs - 1300) < 150);
  assert.equal(await w.status(ali, "POST", `/reels/${draft.id}/publish`), 409);
  assert.equal(
    await w.status(ali, "PATCH", `/reels/${draft.id}`, {
      trim: { startMs: 0, endMs: 1000 },
    }),
    409,
    "a published video is not cut again",
  );

  const other = await w.api(
    ali,
    "POST",
    "/reels",
    { mediaId: await upload(), draft: true },
    201,
  );
  await w.api(ali, "DELETE", `/posts/${other.id}`);
  assert.deepEqual((await w.api(ali, "GET", "/reels/drafts")).reels, []);
  await assert.rejects(
    w.db.media.findUniqueOrThrow({ where: { id: other.media[0].id } }),
  );
});

test("[010-AC28] Download and Remix rules work at once and do not touch older Remixes", async () => {
  const reel = await w.publish(ali, clip, { allowDownload: true });
  const download = () => w.fetch(vali, `/api/reels/${reel.id}/download`);
  const file = await download();
  assert.equal(file.status, 200);
  assert.match(
    file.headers.get("content-disposition"),
    /^attachment; filename="reel-ali-\w+\.mp4"$/,
  );
  await file.arrayBuffer();
  const remix = await w.publish(vali, clip, { remixOfId: reel.id });
  await w.api(ali, "PATCH", `/reels/${reel.id}`, {
    allowDownload: false,
    allowRemix: false,
  });
  assert.equal((await download()).status, 403);
  assert.deepEqual(
    await w.code(vali, "POST", "/reels", {
      mediaId: await upload(vali),
      remixOfId: reel.id,
    }),
    [409, "REMIX_UNAVAILABLE"],
  );
  assert.equal(await w.status(ali, "GET", `/reels/${remix.id}`), 200);
  assert.equal(
    await w.status(vali, "PATCH", `/reels/${reel.id}`, { allowRemix: true }),
    403,
  );
});
