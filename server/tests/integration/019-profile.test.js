import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startReels } from "../helpers/reels.js";
import { sendSaveReminders } from "../../src/services/save.js";

let w;
let number = 0;
before(async () => {
  w = await startReels();
});
after(() => w?.close());

const people = (...names) =>
  Promise.all(names.map((name) => w.person(`${name}${(number += 1)}`)));
const grid = async (who, owner) =>
  (await w.api(who, "GET", `/profiles/${owner.id}/content/posts`)).items.map(
    (item) => item.id,
  );
const saves = async (who, query = "") =>
  (await w.api(who, "GET", `/saves${query}`)).items;
const tagged = async (who, owner, query = "") =>
  (await w.api(who, "GET", `/profiles/${owner.id}/tagged${query}`)).posts.map(
    (post) => post.id,
  );
const tag = async (author, person, status = 201) => {
  const id = await w.put(
    author,
    "post-image",
    "image/png",
    await w.image("red"),
  );
  const post = await w.api(
    author,
    "POST",
    "/posts",
    {
      media: [{ id }],
      people: [{ mediaId: id, accountId: person.id, x: 0.5, y: 0.5 }],
    },
    status,
  );
  await w.s.pipeline.idle();
  return post;
};

test("[019-AC3] [019-AC5] [019-AC6] the owner arranges the grid, pinned posts stay first, dates do not change", async () => {
  const [ali, vali] = await people("grid", "viewer");
  const posts = [];
  for (let i = 0; i < 4; i += 1) posts.push(await w.post(ali));
  const [a, b, c, d] = posts.map((post) => post.id);
  await w.api(ali, "PUT", `/profiles/${ali.id}/pins/posts/${a}`);
  await w.api(ali, "PUT", `/profiles/${ali.id}/grid`, { ids: [b, d, c] });
  assert.deepEqual(await grid(vali, ali), [a, b, d, c]);
  const row = await w.db.post.findUnique({ where: { id: b } });
  assert.equal(+row.publishedAt, +posts[1].publishedAt);
  const fresh = await w.post(ali);
  assert.deepEqual(await grid(vali, ali), [a, fresh.id, b, d, c]);
  assert.equal(
    await w.status(vali, "PUT", `/profiles/${ali.id}/grid`, { ids: [b] }),
    403,
  );
  await w.api(ali, "DELETE", `/profiles/${ali.id}/grid`);
  assert.deepEqual(await grid(vali, ali), [a, fresh.id, d, c, b]);
});

test("[019-AC3] every page of an arranged grid holds each post once", async () => {
  const [ali] = await people("pages");
  const ids = [];
  for (let i = 0; i < 30; i += 1) ids.push((await w.post(ali)).id);
  await w.api(ali, "PUT", `/profiles/${ali.id}/grid`, { ids });
  const all = await w.all(ali, `/profiles/${ali.id}/content/posts`, "items");
  assert.deepEqual(
    all.map((item) => item.id),
    ids,
  );
});

test("[019-AC7] the profile music is a part of at most 30 seconds", async () => {
  const [ali, vali] = await people("song", "listener");
  const audio = await w.addAudio(ali, await w.tone(440, 40));
  await w.api(ali, "PATCH", `/profiles/${ali.id}`, {
    song: { id: audio.id, startMs: 5000 },
  });
  const { song } = await w.api(vali, "GET", `/profiles/${ali.id}`);
  assert.equal(song.audio.id, audio.id);
  assert.equal(song.endMs - song.startMs, 30_000);
  await w.api(ali, "PATCH", `/profiles/${ali.id}`, { song: null });
  assert.equal((await w.api(vali, "GET", `/profiles/${ali.id}`)).song, null);
});

test("[019-AC8] the tag policy is checked on the server", async () => {
  const [ali, vali] = await people("policy", "author");
  await w.api(ali, "PATCH", "/settings", { tagPolicy: "FOLLOWING" });
  assert.equal((await tag(vali, ali, 409)).code, "TAG_NOT_ALLOWED");
  await w.follow(ali, vali);
  await tag(vali, ali);
  await w.api(ali, "PATCH", "/settings", { tagPolicy: "NOBODY" });
  await tag(vali, ali, 409);
});

test("[019-AC9] [019-AC10] [019-AC11] a manual tag waits for the owner, then may join the grid or be removed", async () => {
  const [ali, vali] = await people("approve", "tagger");
  await w.api(ali, "PATCH", "/settings", { tagApproval: true });
  const { id } = await tag(vali, ali);
  assert.deepEqual(await tagged(vali, ali), []);
  assert.deepEqual(await tagged(ali, ali, "?waiting=1"), [id]);
  assert.equal(
    await w.status(vali, "GET", `/profiles/${ali.id}/tagged?waiting=1`),
    403,
  );
  await w.api(ali, "PATCH", `/posts/${id}/people/me`, { approved: true });
  assert.deepEqual(await tagged(vali, ali), [id]);
  assert.deepEqual(await grid(vali, ali), []);
  await w.api(ali, "PATCH", `/posts/${id}/people/me`, { onGrid: true });
  assert.deepEqual(await grid(vali, ali), [id]);
  await w.api(ali, "DELETE", `/posts/${id}/people/me`);
  assert.deepEqual(await tagged(vali, ali), []);
  assert.deepEqual(await grid(vali, ali), []);
});

test("[019-AC1] [019-AC12] saved posts are searched by caption, author, hashtag and the own note", async () => {
  const [ali, vali] = await people("saver", "writer");
  const sea = await w.post(vali, { caption: "Баҳри кабуд", tags: ["sea"] });
  const hill = await w.post(vali, { caption: "Кӯҳ" });
  for (const { id } of [sea, hill]) await w.api(ali, "PUT", `/saves/${id}`);
  await w.api(ali, "PATCH", `/saves/${hill.id}`, { note: "Барои таътил" });
  const found = async (who, q) =>
    (await saves(who, `?q=${encodeURIComponent(q)}`)).map((one) => one.postId);
  assert.deepEqual(await found(ali, "баҳри"), [sea.id]);
  assert.deepEqual(await found(ali, "#sea"), [sea.id]);
  assert.deepEqual(await found(ali, "таътил"), [hill.id]);
  assert.equal((await found(ali, `@${vali.username}`)).length, 2);
  await w.api(vali, "PUT", `/saves/${hill.id}`);
  assert.deepEqual(await found(vali, "таътил"), []);
  assert.equal((await saves(vali))[0].note, null);
  assert.equal(
    await w.status(ali, "PATCH", `/saves/${hill.id}`, {
      note: "x".repeat(201),
    }),
    400,
  );
  await w.db.account.update({
    where: { id: vali.id },
    data: { visibility: "PRIVATE" },
  });
  assert.deepEqual(await found(ali, "баҳри"), []);
});

test("[019-AC13] a saved reminder is sent exactly once", async () => {
  const [ali, vali] = await people("remind", "owner");
  const { id } = await w.post(vali);
  await w.api(ali, "PUT", `/saves/${id}`);
  const remindAt = new Date(Date.now() + 3_600_000).toISOString();
  await w.api(ali, "PATCH", `/saves/${id}`, { remindAt });
  const count = async () =>
    (await w.api(ali, "GET", "/notifications")).notifications.filter(
      (row) => row.kind === "SAVE_REMINDER",
    ).length;
  await sendSaveReminders(w.db);
  assert.equal(await count(), 0);
  const later = new Date(Date.now() + 7_200_000);
  await Promise.all([
    sendSaveReminders(w.db, later),
    sendSaveReminders(w.db, later),
  ]);
  await sendSaveReminders(w.db, later);
  assert.equal(await count(), 1);
});
