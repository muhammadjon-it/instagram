import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { createExportService } from "../../src/services/dataExport.js";
import { startReels } from "../helpers/reels.js";

let w;
before(async () => {
  w = await startReels();
});
after(() => w?.close());

const exportOf = async (who) => {
  const service = createExportService({
    db: w.db,
    storage: w.s.storage,
    now: () => new Date(),
  });
  const { ticket } = await service.start(who.id);
  const { stream } = await service.part(who.id, ticket, "1");
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString("utf8");
  return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("\n}") + 2));
};

test("[012-AC43] the export has the choices of the person, the removal deletes them", async () => {
  const [me, author, refused] = [
    await w.person("me"),
    await w.person("author"),
    await w.person("refused"),
  ];
  const [liked, hidden] = [await w.post(author), await w.post(author)];
  await w.api(me, "POST", "/follows", { followingId: author.id });
  await w.api(author, "POST", "/follows", { followingId: me.id });
  await w.api(me, "PUT", `/favorites/${author.id}`);
  await w.api(author, "PUT", `/favorites/${me.id}`);
  await w.api(me, "POST", "/hidden-words", { words: ["спам"] });
  await w.api(author, "POST", "/hidden-words", { words: ["қарз"] });
  await w.api(me, "PUT", `/posts/${liked.id}/preference`, {
    kind: "INTERESTED",
  });
  await w.api(me, "PUT", `/hidden-posts/${hidden.id}`);
  await w.api(me, "DELETE", `/profiles/${refused.id}/suggestions`);
  await w.api(me, "POST", "/recommendations/reset");

  const data = await exportOf(me);
  assert.deepEqual(
    data.favorites.map((row) => row.username),
    ["author"],
  );
  const { posts, hiddenPosts, notSuggested, hiddenWords, resetAt } =
    data.contentPreferences;
  assert.deepEqual([posts[0].postId, posts[0].kind], [liked.id, "INTERESTED"]);
  assert.equal(hiddenPosts[0].postId, hidden.id);
  assert.equal(notSuggested[0].username, "refused");
  assert.deepEqual(hiddenWords, ["спам"]);
  assert.ok(resetAt);

  await w.db.account.update({
    where: { id: me.id },
    data: { state: "DELETING", deleteAt: new Date(0) },
  });
  await w.s.removal.sweep();
  for (const model of [
    "favorite",
    "postPreference",
    "hiddenPost",
    "suggestionBlock",
  ])
    assert.equal(await w.db[model].count(), 0, model);
  assert.deepEqual(
    (await w.db.hiddenWord.findMany()).map((row) => row.word),
    ["қарз"],
    "the words of others stay",
  );
});

test("[012-AC41] a video post gets a still picture, an old one gets it later", async () => {
  const who = await w.person("video");
  const bytes = await w.clip(["red", "blue"], { size: "320x320" });
  const mediaId = await w.put(who, "post-video", "video/mp4", bytes);
  const { id } = await w.api(
    who,
    "POST",
    "/posts",
    { caption: "", media: [{ id: mediaId }] },
    201,
  );
  await w.s.pipeline.idle();
  const read = async () => (await w.api(who, "GET", `/posts/${id}`)).media[0];
  const check = async () => {
    const { poster } = await read();
    assert.match(poster ?? "", /\/poster\?v=/);
    const res = await w.fetch(who, poster);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "image/webp");
  };
  await check();
  await w.db.media.update({
    where: { id: mediaId },
    data: { posterKey: null },
  });
  assert.equal((await read()).poster, undefined);
  await w.s.pipeline.resume();
  await w.s.pipeline.idle();
  await check();
});
