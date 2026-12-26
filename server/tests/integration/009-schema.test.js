import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { PrismaClient } from "@prisma/client";
import { clearMock, insertMock } from "../../../prisma/mock/apply.mjs";
import { buildMock } from "../../../prisma/mock/build.mjs";
import { listFiles } from "../../../prisma/mock/files.mjs";
import { pairKey } from "../../src/services/pairKey.js";
import { makeAccount, openTestDb, testDatabaseUrl } from "../helpers/env.js";

const run = promisify(execFile);
const MIGRATION = "20261225040000_direct";

let db;
let ali;
let vali;
before(async () => {
  db = await openTestDb();
  ali = (await makeAccount(db, "ali")).id;
  vali = (await makeAccount(db, "vali")).id;
});
after(() => db?.$disconnect());

const makeChat = (a, b) =>
  db.conversation.create({
    data: {
      pairKey: pairKey(a, b),
      participants: { create: [{ accountId: a }, { accountId: b }] },
    },
  });
const say = (conversationId, senderId, body) =>
  db.message.create({
    data: { conversationId, senderId, clientMessageId: body, body },
  });

test("[009-AC1] database keeps one chat of a pair, whoever starts it", async () => {
  const results = await Promise.allSettled(
    Array.from({ length: 8 }, (_, i) =>
      i % 2 ? makeChat(ali, vali) : makeChat(vali, ali),
    ),
  );
  const failed = results.filter(({ status }) => status === "rejected");
  assert.equal(failed.length, 7);
  for (const { reason } of failed) assert.equal(reason.code, "P2002");
  // Гурӯҳ (014) калид надорад ва маҳдуд нест.
  for (let i = 0; i < 2; i++) await db.conversation.create({ data: {} });
});

test("[009-AC13] every message has a growing number", async () => {
  const sami = (await makeAccount(db, "sami")).id;
  const { id } = await makeChat(ali, sami);
  const first = await say(id, ali, "Салом");
  const second = await say(id, sami, "Салом алейкум");
  assert.ok(second.seq > first.seq);
  assert.ok(second.version > first.version);
});

test("[009-AC15] database keeps one reaction per person and message", async () => {
  const zara = (await makeAccount(db, "zara")).id;
  const { id } = await makeChat(ali, zara);
  const message = await say(id, ali, "Расм");
  const react = (accountId, emoji) =>
    db.messageReaction.create({
      data: { messageId: message.id, accountId, emoji },
    });
  await react(ali, "❤️");
  await react(zara, "😂");
  await assert.rejects(react(zara, "👍"), { code: "P2002" });
});

test("[009-AC1] demo chats join a chat that already exists, and clear leaves no orphan", async () => {
  const files = new Map(
    listFiles().map((file) => [
      file.ref,
      { ...file, objectKey: `mock-${file.name}`, byteSize: 1 },
    ]),
  );
  const me = { id: ali, posts: [] };
  const build = () =>
    buildMock({
      now: new Date(),
      passwordHash: "x",
      files,
      me,
      origin: "http://localhost",
    });
  const root = await mkdtemp(path.join(os.tmpdir(), "mock-direct-"));
  const chatsOfAli = () =>
    db.conversation.findMany({
      where: { participants: { some: { accountId: ali } } },
      select: { id: true, pairKey: true },
    });
  try {
    const before = await chatsOfAli();
    const rows = build();
    const other = rows.conversationParticipant.find(
      (row) => row.accountId !== ali,
    ).accountId;
    await insertMock(db, rows);
    // Корбар чати намоиширо нест карда, худаш чати нав сар кард.
    await db.conversation.delete({
      where: { pairKey: pairKey(ali, other) },
    });
    const own = await makeChat(ali, other);
    await insertMock(db, build());
    const chats = await chatsOfAli();
    assert.ok(chats.every((row) => row.pairKey));
    assert.ok(
      (await db.message.count({ where: { conversationId: own.id } })) > 0,
    );
    await clearMock(db, root);
    assert.deepEqual(
      (await chatsOfAli()).map((row) => row.id).sort(),
      before.map((row) => row.id).sort(),
    );
    assert.equal(await db.conversation.count({ where: { id: own.id } }), 0);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

// База дар ҳолати пеш аз 009 сохта мешавад, баъд migration-и нав меояд.
// Ду бор ҳамаи migration-ҳо: дар санҷиши пурра, бо FFmpeg-и файлҳои дигар, 60 сония намерасад.
test(
  "[009-AC1] [009-AC2] old chats of a pair become one, with order and acceptance",
  { timeout: 180_000 },
  async () => {
    const url = new URL(testDatabaseUrl());
    url.pathname = url.pathname.replace(/_test$/, "_old_test");
    const folder = await mkdtemp(path.join(os.tmpdir(), "prisma-old-"));
    const deploy = (schema) =>
      run(
        process.execPath,
        [
          "node_modules/prisma/build/index.js",
          "migrate",
          "deploy",
          "--schema",
          schema,
        ],
        { env: { ...process.env, DATABASE_URL: url.href } },
      );
    const old = new PrismaClient({ datasources: { db: { url: url.href } } });
    const drop = () =>
      db.$executeRawUnsafe(
        `DROP DATABASE IF EXISTS "${url.pathname.slice(1)}" WITH (FORCE)`,
      );
    try {
      await drop();
      await cp("prisma/schema.prisma", path.join(folder, "schema.prisma"));
      await cp("prisma/migrations", path.join(folder, "migrations"), {
        recursive: true,
      });
      for (const name of await readdir("prisma/migrations"))
        if (/^\d/.test(name) && name >= MIGRATION)
          await rm(path.join(folder, "migrations", name), { recursive: true });
      await deploy(path.join(folder, "schema.prisma"));

      const sql = (text) => old.$executeRawUnsafe(text);
      await sql(`INSERT INTO "Account" ("id","username","email","passwordHash")
      SELECT x, x, x || '@example.test', 'x' FROM unnest(ARRAY['b','c']) x`);
      await sql(`INSERT INTO "Conversation" ("id","createdAt") VALUES
      ('newer','2026-02-01'), ('older','2026-01-01'), ('group','2026-01-01')`);
      await sql(`INSERT INTO "ConversationParticipant" ("conversationId","accountId") VALUES
      ('newer','b'), ('newer','c'), ('older','c'), ('older','b'), ('group','b')`);
      // Ҳамон clientMessageId дар ду чат ва сатрҳо на бо тартиби вақт.
      await sql(`INSERT INTO "Message" ("id","conversationId","senderId","clientMessageId","body","createdAt") VALUES
      ('m3','newer','b','same','се','2026-02-03'),
      ('m1','older','b','same','як','2026-01-02'),
      ('m2','older','b','other','ду','2026-01-03')`);
      await deploy("prisma/schema.prisma");

      const chats = await old.conversation.findMany({
        orderBy: { id: "asc" },
        include: { participants: true },
      });
      assert.deepEqual(
        chats.map(({ id, pairKey: key }) => [id, key]),
        [
          ["group", null],
          ["older", "b:c"],
        ],
      );
      const messages = await old.message.findMany({ orderBy: { seq: "asc" } });
      assert.deepEqual(
        messages.map((m) => [m.body, m.conversationId]),
        [
          ["як", "older"],
          ["ду", "older"],
          ["се", "older"],
        ],
      );
      const accepted = Object.fromEntries(
        chats[1].participants.map((p) => [p.accountId, p.acceptedAt]),
      );
      assert.ok(accepted.b, "who wrote has accepted");
      assert.equal(accepted.c, null, "who only received has not");
      // Рақами нав баъди ҳамаи рақамҳои пешина меояд.
      const next = await old.message.create({
        data: {
          conversationId: "older",
          senderId: "c",
          clientMessageId: "n",
          body: "чор",
        },
      });
      assert.ok(next.seq > messages.at(-1).seq);
      assert.ok(next.version > messages.at(-1).version);
    } finally {
      await old.$disconnect();
      await drop();
      await rm(folder, { recursive: true, force: true });
    }
  },
);
