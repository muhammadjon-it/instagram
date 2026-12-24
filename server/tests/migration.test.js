import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("[001-AC1] committed migration contains domain tables and constraints", async () => {
  const sql = await readFile(
    new URL(
      "../../prisma/migrations/20261223113000_init/migration.sql",
      import.meta.url,
    ),
    "utf8",
  );
  for (const table of [
    "Account",
    "Profile",
    "Follow",
    "Media",
    "Post",
    "Story",
    "Reel",
    "Conversation",
    "Message",
  ])
    assert.match(sql, new RegExp(`CREATE TABLE "${table}"`));
  assert.match(sql, /CREATE TYPE "PublicationState"/);
  assert.match(sql, /Follow_followerId_followingId_key/);
  assert.match(sql, /Message_conversationId_senderId_clientMessageId_key/);
});
