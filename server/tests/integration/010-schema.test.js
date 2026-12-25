import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { PrismaClient } from "@prisma/client";
import { openTestDb, testDatabaseUrl } from "../helpers/env.js";

const run = promisify(execFile);
const MIGRATION = "20261225050000_reels";
// Ҳар тест базаро ду бор аз сифр месозад: дар санҷиши пурра 60 сония намерасад.
const SLOW = { timeout: 180_000 };

// База дар ҳолати пеш аз 010 сохта мешавад, баъд migration-и нав меояд.
async function withOldDatabase(work) {
  const db = await openTestDb();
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
    await old.$executeRawUnsafe(`INSERT INTO "Account"
      ("id","username","email","passwordHash","visibility") VALUES
      ('a','a','a@example.test','x','PUBLIC'), ('b','b','b@example.test','x','PRIVATE')`);
    await old.$executeRawUnsafe(`INSERT INTO "Media"
      ("id","ownerId","kind","mimeType","byteSize","state") VALUES
      ('m1','a','reel','video/mp4',1,'PUBLISHED'),
      ('m2','a','reel','video/mp4',1,'FAILED'),
      ('m3','b','reel','video/mp4',1,'PUBLISHED')`);
    await work({
      old,
      upgrade: () => deploy("prisma/schema.prisma"),
    });
  } finally {
    await old.$disconnect();
    await drop();
    await db.$disconnect();
    await rm(folder, { recursive: true, force: true });
  }
}

test(
  "[010-AC37] old Reels become posts with the same ID, time, state and pin",
  SLOW,
  () =>
    withOldDatabase(async ({ old, upgrade }) => {
      await old.$executeRawUnsafe(`INSERT INTO "Reel"
      ("id","authorId","mediaId","state","createdAt","pinnedAt") VALUES
      ('r1','a','m1','PUBLISHED','2026-01-02','2026-02-01'),
      ('r2','a','m2','FAILED','2026-01-03',NULL),
      ('r3','b','m3','ARCHIVED','2026-01-04',NULL)`);
      await old.$executeRawUnsafe(`INSERT INTO "Post"
      ("id","authorId","state","createdAt","publishedAt") VALUES
      ('p1','a','PUBLISHED','2026-01-01','2026-01-01')`);
      await upgrade();

      const rows = await old.post.findMany({
        orderBy: { createdAt: "asc" },
        include: { media: true },
      });
      const day = (date) => date?.toISOString().slice(0, 10) ?? null;
      assert.deepEqual(
        rows.map((row) => [
          row.id,
          row.kind,
          row.state,
          day(row.createdAt),
          day(row.publishedAt),
          day(row.pinnedAt),
          row.inFeed,
          row.media.map((file) => `${file.id}:${file.position}`).join(),
        ]),
        [
          [
            "p1",
            "POST",
            "PUBLISHED",
            "2026-01-01",
            "2026-01-01",
            null,
            true,
            "",
          ],
          [
            "r1",
            "REEL",
            "PUBLISHED",
            "2026-01-02",
            "2026-01-02",
            "2026-02-01",
            false,
            "m1:0",
          ],
          ["r2", "REEL", "FAILED", "2026-01-03", null, null, false, "m2:0"],
          [
            "r3",
            "REEL",
            "ARCHIVED",
            "2026-01-04",
            "2026-01-04",
            null,
            false,
            "m3:0",
          ],
        ],
      );
      const [{ gone }] =
        await old.$queryRaw`SELECT to_regclass('"Reel"') IS NULL AS gone`;
      assert.equal(gone, true);
      const accounts = await old.account.findMany({ orderBy: { id: "asc" } });
      assert.equal(accounts[0].privateSince, null);
      assert.ok(accounts[1].privateSince, "24 hours start now");
    }),
);

test(
  "[010-AC37] if a Reel cannot be moved, the migration stops and nothing is lost",
  SLOW,
  () =>
    withOldDatabase(async ({ old, upgrade }) => {
      // Ду Reel бо як файл: дар ҷадвали нав файл танҳо ба як пост тааллуқ дорад.
      await old.$executeRawUnsafe(`INSERT INTO "Reel" ("id","authorId","mediaId","state") VALUES
      ('r1','a','m1','PUBLISHED'), ('r2','a','m1','PUBLISHED')`);
      await assert.rejects(upgrade(), /Reel: 2 rows, moved 2, files 1/);
      const [{ count }] =
        await old.$queryRaw`SELECT count(*)::int AS count FROM "Reel"`;
      assert.equal(count, 2);
      const [{ posts }] =
        await old.$queryRaw`SELECT count(*)::int AS posts FROM "Post"`;
      assert.equal(posts, 0);
    }),
);
