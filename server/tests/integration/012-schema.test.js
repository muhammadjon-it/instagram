import test from "node:test";
import assert from "node:assert/strict";
import { SLOW, withOldDatabase } from "../helpers/oldDatabase.js";

test(
  "[012-AC42] the new tables come without changing old comments, messages and accounts",
  SLOW,
  () =>
    withOldDatabase(
      "20261226010000_recommendations",
      async ({ old, upgrade }) => {
        await old.$executeRawUnsafe(`INSERT INTO "Account"
          ("id","username","email","passwordHash") VALUES
          ('a','a','a@example.test','x'), ('b','b','b@example.test','x')`);
        await old.$executeRawUnsafe(`INSERT INTO "Post"
          ("id","authorId","state","publishedAt") VALUES ('p','a','PUBLISHED','2026-01-01')`);
        await old.$executeRawUnsafe(`INSERT INTO "Comment"
          ("id","postId","authorId","body") VALUES ('c','p','b','салом')`);
        await upgrade();
        const account = await old.account.findUnique({ where: { id: "a" } });
        const comment = await old.comment.findUnique({ where: { id: "c" } });
        assert.equal(account.tasteSince, null);
        assert.deepEqual([comment.body, comment.hidden], ["салом", false]);
        await old.favorite.create({ data: { ownerId: "a", targetId: "b" } });
        await old.hiddenWord.create({ data: { ownerId: "a", word: "спам" } });
        await assert.rejects(
          old.hiddenWord.create({ data: { ownerId: "a", word: "спам" } }),
          { code: "P2002" },
        );
        await old.account.delete({ where: { id: "a" } });
        assert.equal(await old.favorite.count(), 0);
        assert.equal(await old.hiddenWord.count(), 0);
      },
    ),
);
