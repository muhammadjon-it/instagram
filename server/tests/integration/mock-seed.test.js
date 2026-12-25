// npm run seed ва seed:clear бо файлҳои тахминӣ: шабака ва ffmpeg лозим нестанд.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { openTestDb } from "../helpers/env.js";
import {
  assertLocal,
  clearMock,
  insertMock,
} from "../../../prisma/mock/apply.mjs";
import { buildMock } from "../../../prisma/mock/build.mjs";
import { listFiles } from "../../../prisma/mock/files.mjs";
import { createProfileService } from "../../src/services/profile.js";

let db;
let root;
const files = new Map(
  listFiles().map((file) => [
    file.ref,
    { ...file, objectKey: `mock-${file.name}`, byteSize: 1 },
  ]),
);
const me = {
  id: "me",
  posts: [{ id: "my-post", publishedAt: new Date(Date.now() - 86_400_000) }],
};
const build = (now = new Date()) =>
  buildMock({ now, passwordHash: "x", files, me, origin: "http://localhost" });

before(async () => {
  db = await openTestDb();
  root = await mkdtemp(path.join(os.tmpdir(), "mock-seed-"));
  await db.account.create({
    data: {
      id: "me",
      username: "muhammadjon_it",
      email: "me@example.test",
      passwordHash: "x",
      profile: { create: { bio: "ман" } },
      posts: {
        create: {
          id: "my-post",
          caption: "Аз худам",
          state: "PUBLISHED",
          publishedAt: me.posts[0].publishedAt,
        },
      },
    },
  });
});
after(async () => {
  await db?.$disconnect();
  if (root) await rm(root, { recursive: true, force: true });
});

const mine = () =>
  Promise.all([
    db.account.findUnique({ where: { id: "me" }, include: { profile: true } }),
    db.post.findMany({ where: { authorId: "me" } }),
  ]);
const total = async () => ({
  accounts: await db.account.count(),
  posts: await db.post.count(),
  comments: await db.comment.count(),
  likes: await db.like.count(),
  notifications: await db.notification.count(),
  messages: await db.message.count(),
});

test("production ва базаи интернетӣ рад мешаванд", () => {
  const local = "postgresql://a:b@localhost:5432/x";
  assert.doesNotThrow(() => assertLocal({ DATABASE_URL: local }));
  assert.throws(() =>
    assertLocal({ DATABASE_URL: local, NODE_ENV: "production" }),
  );
  assert.throws(() =>
    assertLocal({ DATABASE_URL: "postgresql://a:b@db.neon.tech/x" }),
  );
  assert.throws(() => assertLocal({}));
});

test("такрор дубликат намесозад, Stories-ро нав мекунад, clear танҳо mock-ро мебардорад", async () => {
  const before = await mine();
  // Саҳифаи дуюми рӯйхатҳо танҳо чунин ID-ро қабул мекунад (services/cursor.js).
  for (const list of Object.values(build()))
    for (const { id } of list) if (id) assert.match(id, /^\w{1,100}$/);
  await insertMock(db, build());
  const first = await total();
  assert.equal(first.accounts, 26);

  // Шумораи профил ба сатрҳои воқеӣ баробар аст, пости пӯшида ба бегона намоён нест.
  const profiles = createProfileService(db);
  const open = await profiles.getByUsername("mehrona.safar", "me");
  assert.equal(
    open.counts.posts,
    (await db.post.count({ where: { authorId: open.id } })) +
      (await db.reel.count({ where: { authorId: open.id } })),
  );
  const closed = await profiles.getByUsername("tanya.sad", "me");
  assert.equal(closed.canView, false);
  const strangers = await db.like.count({
    where: {
      post: { author: { visibility: "PRIVATE" } },
      account: {
        following: {
          none: { status: "ACCEPTED", following: { visibility: "PRIVATE" } },
        },
      },
    },
  });
  assert.equal(strangers, 0);

  const later = new Date(Date.now() + 3 * 86_400_000);
  await insertMock(db, build(later));
  assert.deepEqual(await total(), first);
  assert.ok(
    (await db.story.count({
      where: {
        id: { startsWith: "mock_story_live_" },
        expiresAt: { gt: later },
      },
    })) > 0,
  );
  assert.deepEqual(await mine(), before);

  const [photo] = files.values();
  await writeFile(path.join(root, photo.objectKey), "x");
  await writeFile(path.join(root, "own.webp"), "x");
  await clearMock(db, root);
  assert.deepEqual(await total(), {
    accounts: 1,
    posts: 1,
    comments: 0,
    likes: 0,
    notifications: 0,
    messages: 0,
  });
  assert.equal(await db.media.count(), 0);
  assert.equal(await db.story.count(), 0);
  assert.deepEqual(await readdir(root), ["own.webp"]);
  assert.deepEqual(await mine(), before);
});
