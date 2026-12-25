-- CreateEnum
CREATE TYPE "CardKind" AS ENUM ('POST', 'STORY', 'PROFILE');

-- AlterEnum
ALTER TYPE "ReportKind" ADD VALUE 'MESSAGE';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationKind" ADD VALUE 'MESSAGE';
ALTER TYPE "NotificationKind" ADD VALUE 'STORY_REPLY';

-- DropIndex
DROP INDEX "Message_conversationId_createdAt_idx";

-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "lastActiveAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "shareCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "snapshot" JSONB;

-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "pairKey" TEXT;

-- AlterTable
ALTER TABLE "ConversationParticipant" ADD COLUMN     "acceptedAt" TIMESTAMP(3),
ADD COLUMN     "clearedSeq" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "deliveredSeq" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "seenSeq" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "cardId" TEXT,
ADD COLUMN     "cardKind" "CardKind",
ADD COLUMN     "editedAt" TIMESTAMP(3),
ADD COLUMN     "replyToId" TEXT,
ADD COLUMN     "seq" SERIAL NOT NULL,
ADD COLUMN     "unsentAt" TIMESTAMP(3),
ADD COLUMN     "version" SERIAL NOT NULL;

-- CreateTable
CREATE TABLE "MessageReaction" (
    "messageId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "emoji" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessageReaction_pkey" PRIMARY KEY ("messageId","accountId")
);

-- Маълумоти пешина (ADR-0037).

-- Рақами паём аз рӯйи вақт. Ҳисобкунак ҳангоми иловаи сутун аллакай аз шумораи сатрҳо гузаштааст.
UPDATE "Message" m
SET "seq" = o."n", "version" = o."n"
FROM (
  SELECT "id", row_number() OVER (ORDER BY "createdAt", "id")::int AS "n" FROM "Message"
) o
WHERE o."id" = m."id";

-- Чатҳои дунафара. keepId: чати қадимтарини ҳамон ҷуфт. COLLATE "C" ҳамон тартиби sort() дар JavaScript аст.
CREATE TEMP TABLE "pair_chat" AS
SELECT p."id", p."key",
  first_value(p."id") OVER (PARTITION BY p."key" ORDER BY p."createdAt", p."id") AS "keepId"
FROM (
  SELECT c."id", c."createdAt",
    string_agg(cp."accountId", ':' ORDER BY cp."accountId" COLLATE "C") AS "key"
  FROM "Conversation" c
  JOIN "ConversationParticipant" cp ON cp."conversationId" = c."id"
  GROUP BY c."id"
  HAVING count(*) = 2
) p;

-- Агар як ҷуфт якчанд чат дошта бошад, паёмҳо ба чати қадимтарин мегузаранд. Ягон паём нест намешавад.
UPDATE "Message" m
SET "conversationId" = x."keepId",
    "clientMessageId" = x."id" || ':' || m."clientMessageId"
FROM "pair_chat" x
WHERE x."id" = m."conversationId" AND x."id" <> x."keepId";

DELETE FROM "Conversation" c
USING "pair_chat" x
WHERE x."id" = c."id" AND x."id" <> x."keepId";

UPDATE "Conversation" c
SET "pairKey" = x."key"
FROM "pair_chat" x
WHERE x."id" = c."id";

DROP TABLE "pair_chat";

-- Кӣ ба чат навиштааст, онро қабул кардааст (R-129).
UPDATE "ConversationParticipant" p
SET "acceptedAt" = m."first"
FROM (
  SELECT "conversationId", "senderId", min("createdAt") AS "first"
  FROM "Message" GROUP BY 1, 2
) m
WHERE m."conversationId" = p."conversationId" AND m."senderId" = p."accountId";

-- CreateIndex
CREATE INDEX "MessageReaction_accountId_idx" ON "MessageReaction"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_pairKey_key" ON "Conversation"("pairKey");

-- CreateIndex
CREATE UNIQUE INDEX "Message_seq_key" ON "Message"("seq");

-- CreateIndex
CREATE INDEX "Message_conversationId_seq_idx" ON "Message"("conversationId", "seq");

-- CreateIndex
CREATE INDEX "Message_conversationId_version_idx" ON "Message"("conversationId", "version");

-- CreateIndex
CREATE INDEX "Message_replyToId_idx" ON "Message"("replyToId");

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_replyToId_fkey" FOREIGN KEY ("replyToId") REFERENCES "Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageReaction" ADD CONSTRAINT "MessageReaction_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageReaction" ADD CONSTRAINT "MessageReaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

