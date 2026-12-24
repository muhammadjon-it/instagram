import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("[001-AC1] schema defines durable domain models", () => {
  const schema = fs.readFileSync("prisma/schema.prisma", "utf8");
  for (const model of [
    "Account",
    "Profile",
    "Follow",
    "Media",
    "Post",
    "Story",
    "Reel",
    "Conversation",
    "Message",
    "Like",
    "ConversationParticipant",
    "IdempotencyRecord",
  ]) {
    assert.match(schema, new RegExp(`model ${model}\\s`));
  }
});

test("[001-AC7] schema contains uniqueness constraints", () => {
  const schema = fs.readFileSync("prisma/schema.prisma", "utf8");
  assert.match(schema, /@@unique\(\[followerId, followingId\]\)/);
  assert.match(
    schema,
    /@@unique\(\[conversationId, senderId, clientMessageId\]\)/,
  );
});
