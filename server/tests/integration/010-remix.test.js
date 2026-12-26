import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { colorAt, loudness, startReels } from "../helpers/reels.js";

const HOUR = 60 * 60_000;
let w;
let ali;
let vali;
let sami;
let clock = 0;
before(async () => {
  w = await startReels({ now: () => new Date(Date.now() + clock) });
  ali = await w.person("ali");
  vali = await w.person("vali");
  sami = await w.person("sami");
});
after(() => w?.close());

const visibility = (who, value) =>
  w.api(who, "PATCH", `/accounts/${who.id}/visibility`, { visibility: value });
const pair = async () => {
  const original = await w.publish(ali, await w.clip(["red"], { hz: 440 }));
  const remix = await w.publish(
    vali,
    await w.clip(["blue", "lime"], { hz: 2000 }),
    { remixOfId: original.id },
  );
  return { original, remix };
};

test("[010-AC29] a Remix shows both videos side by side with both sounds and names the author", async () => {
  const { original, remix } = await pair();
  assert.equal(remix.state, "PUBLISHED");
  assert.deepEqual(remix.reel.remixOf, {
    id: original.id,
    author: { id: ali.id, username: "ali" },
  });
  const file = await w.save(sami, remix.media[0].url, "remix.mp4");
  assert.deepEqual([remix.media[0].width, remix.media[0].height], [720, 1280]);
  assert.ok(Math.abs(remix.media[0].durationMs - 2000) < 150);
  assert.equal(await colorAt(file, 0.3, "left"), "red");
  assert.equal(await colorAt(file, 0.3, "right"), "blue");
  // Асли 1-сонияӣ такрор мешавад.
  assert.equal(await colorAt(file, 1.5, "left"), "red");
  assert.equal(await colorAt(file, 1.5, "right"), "lime");
  assert.ok((await loudness(file, 440)) > -35);
  assert.ok((await loudness(file, 2000)) > -35);
});

test("[010-AC29] only a public Reel that allows it can be remixed, and not a Remix", async () => {
  const { original, remix } = await pair();
  const closed = await w.person("closed", "PRIVATE");
  await w.follow(vali, closed);
  const secret = await w.reel(closed);
  const forbiddenOne = await w.reel(ali, { allowRemix: false });
  const mediaId = await w.put(vali, "reel", "video/mp4", await w.clip(["red"]));
  for (const id of [secret.id, forbiddenOne.id, remix.id, "nothing", 5])
    assert.deepEqual(
      await w.code(vali, "POST", "/reels", { mediaId, remixOfId: id }),
      [409, "REMIX_UNAVAILABLE"],
    );
  assert.equal(
    (await w.api(sami, "GET", `/reels/${original.id}`)).reel.canRemix,
    true,
  );
  assert.equal(
    (await w.api(sami, "GET", `/reels/${remix.id}`)).reel.canRemix,
    false,
  );
});

test("[010-AC30] a Remix hides with its original and comes back, also for its own author", async () => {
  const { original, remix } = await pair();
  const seen = async (who) => [
    await w.status(who, "GET", `/reels/${remix.id}`),
    (await w.fetch(who, remix.media[0].url)).status,
    (await w.fetch(who, remix.media[0].poster)).status,
    (await w.api(who, "GET", `/profiles/${vali.id}/content/reels`)).items.some(
      ({ id }) => id === remix.id,
    ),
  ];
  const open = [200, 200, 200, true];
  const shut = [403, 403, 403, false];
  const counts = async () =>
    (await w.api(sami, "GET", `/profiles/${vali.id}`)).counts.posts;
  const total = await counts();
  assert.deepEqual(await seen(sami), open);
  await w.api(ali, "POST", `/posts/${original.id}/archive`);
  assert.deepEqual(await seen(sami), shut);
  assert.deepEqual(await seen(vali), shut);
  assert.equal(await counts(), total - 1);
  await w.api(ali, "POST", `/posts/${original.id}/restore`);
  assert.deepEqual(await seen(sami), open);

  await visibility(ali, "PRIVATE");
  assert.deepEqual(await seen(sami), shut);
  clock += 23 * HOUR;
  await w.s.removal.sweep();
  await visibility(ali, "PUBLIC");
  assert.deepEqual(await seen(sami), open, "23 hours: it comes back");
  // Ҳисоби 24 соат аз Private-и нав аз сифр сар мешавад.
  await visibility(ali, "PRIVATE");
  await w.s.removal.sweep();
  assert.ok(await w.db.post.count({ where: { id: remix.id } }));
});

test("[010-AC30] after 24 private hours or a deleted original the Remix and its files are gone", async () => {
  await visibility(ali, "PUBLIC");
  const [first, second] = [await pair(), await pair()];
  const files = async ({ remix }) => {
    const media = await w.db.media.findUnique({
      where: { id: remix.media[0].id },
    });
    return [media.objectKey, media.displayKey, media.posterKey];
  };
  const gone = async (keys, { remix }) => {
    // Файлҳо баъди ҷавоби сервер нест мешаванд.
    for (const key of keys) {
      for (let i = 0; i < 50; i++) {
        if (!(await w.s.storage.size(key).catch(() => 0))) break;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      await assert.rejects(w.s.storage.size(key), { code: "ENOENT" });
    }
    assert.equal(await w.db.post.count({ where: { id: remix.id } }), 0);
    assert.equal(
      await w.db.media.count({ where: { id: remix.media[0].id } }),
      0,
    );
  };
  const keys = [await files(first), await files(second)];
  await w.api(ali, "DELETE", `/posts/${first.original.id}`);
  await gone(keys[0], first);
  await visibility(ali, "PRIVATE");
  clock += 25 * HOUR;
  await w.s.removal.sweep();
  await gone(keys[1], second);
  assert.equal(
    await w.status(ali, "GET", `/reels/${second.original.id}`),
    200,
    "the original stays",
  );
});
