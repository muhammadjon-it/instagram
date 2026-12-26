import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readdirSync } from "node:fs";
import { startReels } from "../helpers/reels.js";
import { STICKERS } from "../../src/services/storyElements.js";

let w;
let ali;
let vali;
let madina;
let stub;
let asked = [];
before(async () => {
  stub = createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    asked.push(url.searchParams.get("q"));
    const fail = url.searchParams.get("q").includes("хато");
    res.setHeader("content-type", "application/json");
    res.end(
      JSON.stringify(
        fail
          ? { responseStatus: 429, responseData: { translatedText: "LIMIT" } }
          : {
              responseStatus: 200,
              responseData: {
                translatedText: `[${url.searchParams.get("langpair")}] ${url.searchParams.get("q")}`,
              },
            },
      ),
    );
  }).listen(0);
  process.env.TRANSLATE_URL = `http://127.0.0.1:${stub.address().port}/get`;
  w = await startReels();
  ali = await w.person("ali");
  vali = await w.person("vali");
  madina = await w.person("madina", "PRIVATE");
});
after(async () => {
  stub.close();
  await w?.close();
});

let n = 0;
// Файли боркардаи ҳанӯз нашрнашуда.
const file = (who, data = {}) =>
  w.db.media.create({
    data: {
      ownerId: who.id,
      kind: "post-image",
      mimeType: "image/webp",
      byteSize: 1,
      objectKey: `f017-${(n += 1)}`,
      width: 10,
      height: 10,
      ...data,
    },
  });
const post = async (who, body) => {
  const media = await file(who);
  const res = await w.s.call(who.id, "POST", "/api/posts", {
    media: [{ id: media.id }],
    ...(typeof body === "function" ? body(media) : body),
  });
  return { res, media };
};
const publish = async (who, body) => {
  const { res, media } = await post(who, body);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  await w.db.media.update({
    where: { id: media.id },
    data: { state: "PUBLISHED" },
  });
  await w.db.post.update({
    where: { id: res.body.id },
    data: { state: "PUBLISHED", publishedAt: new Date() },
  });
  return res.body.id;
};

test("[017-AC5] up to three topics are kept, the fourth is refused", async () => {
  const id = await publish(ali, { topics: ["FOOD", "ART"] });
  const seen = await w.api(vali, "GET", `/posts/${id}`);
  assert.deepEqual(seen.topics.sort(), ["ART", "FOOD"]);
  const { res } = await post(ali, {
    topics: ["FOOD", "ART", "CARS", "MUSIC"],
  });
  assert.equal(res.status, 400);
});

test("[017-AC8] [017-AC9] a place is stored, suggested and shows only posts the viewer may see", async () => {
  const open = await publish(ali, { place: "  Душанбе \n Боғ " });
  await publish(madina, { place: "Душанбе махфӣ" });
  const long = await post(ali, { place: "x".repeat(101) });
  assert.equal(long.res.status, 400);
  const names = await w.api(vali, "GET", "/places?q=душанбе");
  assert.deepEqual(names.places, [{ name: "Душанбе Боғ", postCount: 1 }]);
  const page = await w.api(
    vali,
    "GET",
    `/places/posts?name=${encodeURIComponent("Душанбе Боғ")}`,
  );
  assert.deepEqual(
    page.posts.map((p) => p.id),
    [open],
  );
  const hidden = await w.api(
    vali,
    "GET",
    `/places/posts?name=${encodeURIComponent("Душанбе махфӣ")}`,
  );
  assert.deepEqual(hidden.posts, []);
  const found = await w.api(vali, "GET", "/search?type=places&q=душанбе");
  assert.equal(found.places.length, 1);
});

test("[017-AC6] [017-AC7] tagged people are checked, listed under Tagged and can remove their tag", async () => {
  const id = await publish(ali, (media) => ({
    people: [{ accountId: vali.id, mediaId: media.id, x: 0.2, y: 0.8 }],
  }));
  const seen = await w.api(ali, "GET", `/posts/${id}`);
  assert.equal(seen.people[0].username, "vali");
  assert.equal(seen.people[0].x, 0.2);
  for (const people of [
    [{ accountId: "nobody" }],
    [{ accountId: vali.id }, { accountId: vali.id }],
    Array.from({ length: 21 }, (_, i) => ({ accountId: `a${i}` })),
  ])
    assert.equal((await post(ali, { people })).res.status, 400);
  const tagged = await w.api(madina, "GET", `/profiles/${vali.id}/tagged`);
  assert.deepEqual(
    tagged.posts.map((p) => p.id),
    [id],
  );
  assert.equal(
    (await w.api(ali, "GET", `/profiles/${vali.id}`)).hasTagged,
    true,
  );
  await w.api(vali, "DELETE", `/posts/${id}/people/me`);
  assert.deepEqual(
    (await w.api(ali, "GET", `/profiles/${vali.id}/tagged`)).posts,
    [],
  );
});

test("[017-AC7] a tag gives no right to view a private post", async () => {
  const id = await publish(madina, { people: [{ accountId: vali.id }] });
  assert.equal(await w.status(vali, "GET", `/posts/${id}`), 403);
  assert.deepEqual(
    (await w.api(vali, "GET", `/profiles/${vali.id}/tagged`)).posts,
    [],
  );
});

test("[017-AC3] [017-AC4] a draft is kept with its files and only its owner reaches it", async () => {
  const media = await file(ali);
  const draft = await w.api(
    ali,
    "POST",
    "/drafts",
    { kind: "POST", data: { caption: "Нимкора" }, mediaIds: [media.id] },
    201,
  );
  assert.equal(draft.data.caption, "Нимкора");
  assert.equal(draft.media[0].id, media.id);
  assert.equal((await w.api(ali, "GET", "/drafts")).drafts.length, 1);
  assert.deepEqual((await w.api(vali, "GET", "/drafts")).drafts, []);
  for (const [method, url] of [
    ["GET", `/drafts/${draft.id}`],
    ["DELETE", `/drafts/${draft.id}`],
    ["GET", `/media/${media.id}`],
  ])
    assert.equal(await w.status(vali, method, url), 403, `${method} ${url}`);
  const foreign = await file(vali);
  assert.equal(
    await w.status(ali, "POST", "/drafts", {
      kind: "POST",
      data: {},
      mediaIds: [foreign.id],
    }),
    403,
  );
  await w.api(ali, "PUT", `/drafts/${draft.id}`, {
    data: { caption: "Нав" },
    mediaIds: [],
  });
  assert.equal(await w.db.media.count({ where: { id: media.id } }), 0);
  await w.api(ali, "DELETE", `/drafts/${draft.id}`);
  assert.equal(await w.db.draft.count(), 0);
});

test("[017-AC3] the 21st draft is refused", async () => {
  await w.db.draft.createMany({
    data: Array.from({ length: 20 }, () => ({
      accountId: vali.id,
      kind: "POST",
      data: {},
    })),
  });
  assert.deepEqual(
    await w.code(vali, "POST", "/drafts", {
      kind: "POST",
      data: {},
      mediaIds: [],
    }),
    [409, "DRAFT_LIMIT"],
  );
});

const track = () =>
  w.db.audio.create({
    data: {
      kind: "LIBRARY",
      title: "Санҷиш",
      file: "rain.m4a",
      durationMs: 60000,
    },
  });

test("[017-AC11] [017-AC13] [017-AC15] post music: chosen part, its page, and a refused track creates nothing", async () => {
  const audio = await track();
  const id = await publish(ali, { audio: { id: audio.id, startMs: 5000 } });
  const seen = await w.api(vali, "GET", `/posts/${id}`);
  assert.equal(seen.audio.title, "Санҷиш");
  assert.equal(seen.audio.startMs, 5000);
  const uses = await w.api(vali, "GET", `/audio/${audio.id}/reels`);
  assert.deepEqual(
    uses.reels.map((p) => p.id),
    [id],
  );
  const found = await w.api(vali, "GET", "/search?type=audio&q=санҷиш");
  assert.equal(found.audio[0].id, audio.id);
  const before = await w.db.post.count();
  const { res } = await post(ali, { audio: { id: "gone" } });
  assert.deepEqual([res.status, res.body.code], [409, "AUDIO_UNAVAILABLE"]);
  assert.equal(
    (await post(ali, { audio: { id: audio.id, startMs: 60000 } })).res.status,
    400,
  );
  assert.equal(await w.db.post.count(), before);
});

test("[017-AC14] [017-AC15] stickers are placed and sized; a missing one stops publishing", async () => {
  assert.deepEqual(
    readdirSync("client/public/stickers").sort(),
    STICKERS.map((name) => `${name}.svg`).sort(),
  );
  const audio = await track();
  const story = async (elements) => {
    const media = await file(ali, {
      kind: "story",
      state: "PUBLISHED",
      queuedAt: new Date(),
    });
    return w.s.call(ali.id, "POST", "/api/stories", {
      mediaId: media.id,
      audio: { id: audio.id },
      elements,
    });
  };
  const good = await story([
    { kind: "STICKER", x: 0.3, y: 0.4, sticker: "heart", scale: 2 },
    { kind: "STICKER", x: 0.6, y: 0.4, sticker: "star" },
  ]);
  assert.equal(good.status, 201, JSON.stringify(good.body));
  assert.equal(good.body.elements.length, 2);
  assert.equal(good.body.audio.id, audio.id);
  const bad = await story([
    { kind: "STICKER", x: 0.3, y: 0.4, sticker: "dragon" },
  ]);
  assert.deepEqual([bad.status, bad.body.code], [409, "STICKER_UNAVAILABLE"]);
});

test("[017-AC16] [017-AC17] translation on request only, never for a private account", async () => {
  const id = await publish(ali, { caption: "Привет мир\nСалам" });
  asked = [];
  const seen = await w.api(vali, "GET", `/posts/${id}`);
  assert.equal(seen.translatable, true);
  assert.deepEqual(asked, []);
  const out = await w.api(vali, "POST", `/posts/${id}/translation`, {
    language: "en",
  });
  assert.equal(out.text, "[ru|en] Привет мир\n[ru|en] Салам");
  const failing = await publish(ali, { caption: "Здесь хато" });
  assert.deepEqual(
    await w.code(vali, "POST", `/posts/${failing}/translation`, {
      language: "en",
    }),
    [503, "TRANSLATION_UNAVAILABLE"],
  );
  const private_ = await publish(madina, { caption: "Секрет" });
  asked = [];
  assert.equal(
    (await w.api(madina, "GET", `/posts/${private_}`)).translatable,
    false,
  );
  assert.equal(
    await w.status(madina, "POST", `/posts/${private_}/translation`, {
      language: "en",
    }),
    503,
  );
  assert.equal(
    await w.status(vali, "POST", `/posts/${private_}/translation`, {
      language: "en",
    }),
    403,
  );
  assert.deepEqual(asked, []);
});

test("[017-AC18] the verified mark comes only from the database", async () => {
  const id = await publish(ali, {});
  assert.equal(
    (await w.api(vali, "GET", `/posts/${id}`)).author.verified,
    false,
  );
  await w.db.account.update({
    where: { id: ali.id },
    data: { verifiedAt: new Date() },
  });
  assert.equal(
    (await w.api(vali, "GET", `/posts/${id}`)).author.verified,
    true,
  );
  assert.equal(
    (await w.api(vali, "GET", `/profiles/${ali.id}`)).verified,
    true,
  );
  const found = await w.api(vali, "GET", "/search?type=accounts&q=ali");
  assert.equal(found.accounts[0].verified, true);
});
