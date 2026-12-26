import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { createExportService } from "../../src/services/dataExport.js";
import { PASSWORD, startSite } from "../helpers/browser.js";

const run = promisify(execFile);
// tar-и худи Windows ZIP-ро мекушояд; дар дигар системаҳо unzip.
const unpack = (file, dir) =>
  process.platform === "win32"
    ? run(path.join(process.env.SystemRoot, "System32", "tar.exe"), [
        "-xf",
        file,
        "-C",
        dir,
      ])
    : run("unzip", ["-q", file, "-d", dir]);
let s;
let dir;
before(async () => {
  s = await startSite();
  dir = await mkdtemp(path.join(os.tmpdir(), "instagram-zip-"));
});
after(async () => {
  await s?.close();
  if (dir) await rm(dir, { recursive: true, force: true });
});
async function open(bytes, name) {
  const target = path.join(dir, name);
  await mkdir(target);
  await writeFile(`${target}.zip`, bytes);
  await unpack(`${target}.zip`, target);
  return target;
}
const file = async (owner, kind, bytes, extra) =>
  s.db.media.create({
    data: {
      ownerId: owner.id,
      kind,
      mimeType: "image/jpeg",
      byteSize: bytes.length,
      state: "PUBLISHED",
      objectKey: (await s.storage.put({ bytes })).objectKey,
      ...extra,
    },
  });

test("[005-AC31] [011-AC25] archive holds the own data and files, nothing of others and no secrets", async () => {
  await s.reset();
  const ali = await s.account("ali");
  const vali = await s.account("vali");
  const photo = Buffer.from([...Array(70_000).keys()].map((n) => n % 251));
  const image = await file(ali, "post-image", photo);
  const foreign = await file(
    vali,
    "message-image",
    Buffer.from("foreign file"),
  );
  await s.db.post.create({
    data: {
      authorId: ali.id,
      caption: "Баҳор 🌸",
      state: "PUBLISHED",
      media: { connect: { id: image.id } },
    },
  });
  const post = await s.db.post.create({
    data: { authorId: vali.id, caption: "caption of vali", state: "PUBLISHED" },
  });
  await s.db.like.create({ data: { postId: post.id, accountId: ali.id } });
  // Тамоси худам ҳаст, ҳатто агар дар профил пинҳон бошад. Тамоси дигарон не.
  await s.db.business.createMany({
    data: [
      { accountId: ali.id, category: "SHOP", phone: "+992901111111" },
      { accountId: vali.id, category: "SHOP", phone: "+992902222222" },
    ],
  });
  await s.db.follow.create({
    data: { followerId: ali.id, followingId: vali.id },
  });
  const chat = await s.db.conversation.create({
    data: {
      participants: { create: [{ accountId: ali.id }, { accountId: vali.id }] },
    },
  });
  const say = (sender, body, mediaId) =>
    s.db.message.create({
      data: {
        conversationId: chat.id,
        senderId: sender.id,
        clientMessageId: body,
        body,
        mediaId,
      },
    });
  await say(ali, "my own words");
  await say(vali, "words of vali", foreign.id);

  const me = s.browser();
  await me.login("ali");
  const ask = (password) => me.post("/settings/export", { password });
  assert.equal((await ask("wrong-one")).status, 403);
  assert.equal(
    (await me.get("/settings/export/1")).status,
    401,
    "no archive without the password",
  );
  assert.deepEqual((await ask(PASSWORD)).body, { parts: 1 });
  const cookie = [...me.jar]
    .map(([key, value]) => `${key}=${value}`)
    .join("; ");
  const res = await fetch(`${s.base}/api/settings/export/1`, {
    headers: { cookie },
  });
  assert.equal(res.status, 200);
  assert.match(
    res.headers.get("content-disposition"),
    /attachment; filename="instagram-ali\.zip"/,
  );
  const bytes = Buffer.from(await res.arrayBuffer());
  assert.equal(bytes.length, Number(res.headers.get("content-length")));
  const target = await open(bytes, "full");
  assert.deepEqual((await readdir(target)).sort(), ["data.json", "media"]);
  assert.deepEqual(await readdir(path.join(target, "media")), [
    `${image.id}.jpg`,
  ]);
  assert.deepEqual(
    await readFile(path.join(target, "media", `${image.id}.jpg`)),
    photo,
  );
  const text = await readFile(path.join(target, "data.json"), "utf8");
  const data = JSON.parse(text);
  assert.equal(data.account.email, "ali@example.test");
  assert.deepEqual(data.business, {
    category: "SHOP",
    phone: "+992901111111",
    email: null,
    address: null,
  });
  assert.equal(data.posts[0].caption, "Баҳор 🌸");
  assert.deepEqual(data.posts[0].files, [`media/${image.id}.jpg`]);
  assert.equal(data.likes[0].postId, post.id);
  assert.equal(data.following[0].username, "vali");
  assert.deepEqual(
    data.messages.map((m) => m.text),
    ["my own words"],
  );
  for (const secret of [
    "words of vali",
    "caption of vali",
    "vali@example",
    "+992902222222",
    "argon2",
    "tokenHash",
    me.jar.get("ig_session"),
  ])
    assert.ok(!text.includes(secret), secret);
  assert.equal((await me.get("/settings/export/2")).status, 404);
  assert.equal((await me.get("/settings/export/x")).status, 404);
  s.wait(601);
  assert.equal((await me.get("/settings/export/1")).status, 401);
});

test("[005-AC31] big archives are split, a lost file does not stop the rest", async () => {
  await s.reset();
  const ali = await s.account("ali");
  const sizes = [6, 6, 6, 20];
  const rows = [];
  for (const [i, size] of sizes.entries())
    rows.push(
      await file(ali, "reel", Buffer.alloc(size, 65 + i), {
        createdAt: new Date(1e12 + i),
      }),
    );
  await s.storage.remove(rows[1].objectKey);
  const service = createExportService({
    db: s.db,
    storage: s.storage,
    now: s.now,
    partBytes: 12,
  });
  const { ticket, parts } = await service.start(ali.id);
  assert.equal(parts, 3);
  const found = [];
  for (let n = 1; n <= parts; n += 1) {
    const { stream, name } = await service.part(ali.id, ticket, String(n));
    assert.equal(name, `instagram-ali-${n}.zip`);
    const target = await open(
      Buffer.concat(await stream.toArray()),
      `part${n}`,
    );
    found.push((await readdir(path.join(target, "media"))).length);
  }
  assert.deepEqual(found, [1, 1, 1]);
});

test("[008-AC53] archive holds own Stories, Highlights, Close Friends and answers, not the viewers", async () => {
  await s.reset();
  const ali = await s.account("ali");
  const vali = await s.account("vali");
  const story = async (owner, bytes, element) =>
    s.db.story.create({
      data: {
        authorId: owner.id,
        mediaId: (await file(owner, "story", Buffer.from(bytes))).id,
        state: "PUBLISHED",
        publishedAt: new Date(),
        expiresAt: new Date(Date.now() + 1000),
        elements: { create: { kind: "QUESTION", x: 0.5, y: 0.5, ...element } },
      },
      include: { elements: true },
    });
  const own = await story(ali, "own story", { data: { question: "my ask" } });
  const other = await story(vali, "story of vali", {
    data: { question: "ask of vali" },
  });
  const answer = (by, { elements }, text) =>
    s.db.storyAnswer.create({
      data: { elementId: elements[0].id, accountId: by.id, slot: text, text },
    });
  await answer(ali, other, "answer of ali");
  await answer(vali, own, "answer of vali");
  await s.db.storyView.create({
    data: { storyId: own.id, accountId: vali.id, likedAt: new Date() },
  });
  await s.db.highlight.create({
    data: {
      accountId: ali.id,
      name: "Сафар",
      items: { create: { storyId: own.id } },
    },
  });

  const service = createExportService({
    db: s.db,
    storage: s.storage,
    now: s.now,
  });
  const { ticket } = await service.start(ali.id);
  const { stream } = await service.part(ali.id, ticket, "1");
  const target = await open(Buffer.concat(await stream.toArray()), "stories");
  const text = await readFile(path.join(target, "data.json"), "utf8");
  const data = JSON.parse(text);
  assert.deepEqual(data.stories[0].files, [`media/${own.mediaId}.jpg`]);
  assert.deepEqual(await readdir(path.join(target, "media")), [
    `${own.mediaId}.jpg`,
  ]);
  assert.equal(data.stories[0].elements[0].question, "my ask");
  assert.equal(data.highlights[0].name, "Сафар");
  assert.deepEqual(data.highlights[0].stories, [own.id]);
  assert.equal(data.storyAnswers[0].text, "answer of ali");
  assert.deepEqual(data.closeFriends, []);
  assert.ok(!text.includes("answer of vali"));
  assert.ok(!text.includes('"vali"'), "no viewer is named");

  await s.db.closeFriend.create({
    data: { ownerId: ali.id, friendId: vali.id },
  });
  await s.db.closeFriend.create({
    data: { ownerId: vali.id, friendId: ali.id },
  });
  const again = await service.start(ali.id);
  const part = await service.part(ali.id, again.ticket, "1");
  const second = await open(
    Buffer.concat(await part.stream.toArray()),
    "friends",
  );
  const { closeFriends } = JSON.parse(
    await readFile(path.join(second, "data.json"), "utf8"),
  );
  assert.deepEqual(
    closeFriends.map(({ username }) => username),
    ["vali"],
  );
});
