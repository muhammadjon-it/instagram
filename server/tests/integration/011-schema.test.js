import test from "node:test";
import assert from "node:assert/strict";
import { SLOW, withOldDatabase } from "../helpers/oldDatabase.js";

test(
  "[011-AC12] [011-AC18] old follows and Story views enter the statistics with their own time",
  SLOW,
  () =>
    withOldDatabase(
      "20261225060000_business_insights",
      async ({ old, upgrade }) => {
        const sql = (text) => old.$executeRawUnsafe(text);
        await sql(`INSERT INTO "Account" ("id","username","email","passwordHash")
          SELECT x, x, x || '@example.test', 'x' FROM unnest(ARRAY['a','b','c']) x`);
        await sql(`INSERT INTO "Follow" ("id","followerId","followingId","status","createdAt") VALUES
          ('f1','b','a','ACCEPTED','2026-01-02'), ('f2','c','a','PENDING','2026-01-03')`);
        await sql(
          `INSERT INTO "Story" ("id","authorId","state","expiresAt") VALUES ('s','a','PUBLISHED','2026-01-05')`,
        );
        await sql(
          `INSERT INTO "StoryView" ("storyId","accountId","createdAt") VALUES ('s','b','2026-01-04')`,
        );
        await upgrade();

        const day = (row) => row.createdAt.toISOString().slice(0, 10);
        const events = await old.followEvent.findMany();
        assert.deepEqual(
          events.map((e) => [e.followerId, e.followingId, e.gained, day(e)]),
          [["b", "a", true, "2026-01-02"]],
        );
        const opens = await old.storyOpen.findMany();
        assert.deepEqual(
          opens.map((o) => [o.storyId, o.accountId, day(o)]),
          [["s", "b", "2026-01-04"]],
        );
        assert.equal(await old.follow.count(), 2);
        assert.equal(await old.storyView.count(), 1);
        const accounts = await old.account.findMany();
        assert.ok(accounts.every((row) => row.accountType === "PERSONAL"));
      },
    ),
);
