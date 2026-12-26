-- CreateEnum
CREATE TYPE "PlanChoice" AS ENUM ('GOING', 'MAYBE', 'NO');

-- AlterEnum
ALTER TYPE "NotificationKind" ADD VALUE 'CHAT_EVENT';

-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "vanishing" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ConversationParticipant" ADD COLUMN     "wallpaperId" TEXT;

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "pinnedAt" TIMESTAMP(3),
ADD COLUMN     "plan" JSONB,
ADD COLUMN     "poll" JSONB,
ADD COLUMN     "remindAt" TIMESTAMP(3),
ADD COLUMN     "vanish" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PollVote" (
    "messageId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "option" INTEGER NOT NULL,

    CONSTRAINT "PollVote_pkey" PRIMARY KEY ("messageId","accountId","option")
);

-- CreateTable
CREATE TABLE "PlanAnswer" (
    "messageId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "choice" "PlanChoice" NOT NULL,

    CONSTRAINT "PlanAnswer_pkey" PRIMARY KEY ("messageId","accountId")
);

-- CreateTable
CREATE TABLE "QuickReply" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "shortcut" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuickReply_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PollVote_accountId_idx" ON "PollVote"("accountId");

-- CreateIndex
CREATE INDEX "PlanAnswer_accountId_idx" ON "PlanAnswer"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "QuickReply_accountId_shortcut_key" ON "QuickReply"("accountId", "shortcut");

-- CreateIndex
CREATE INDEX "ConversationParticipant_wallpaperId_idx" ON "ConversationParticipant"("wallpaperId");

-- CreateIndex
CREATE INDEX "Message_vanish_unsentAt_idx" ON "Message"("vanish", "unsentAt");

-- CreateIndex
CREATE INDEX "Message_remindAt_idx" ON "Message"("remindAt");

-- AddForeignKey
ALTER TABLE "ConversationParticipant" ADD CONSTRAINT "ConversationParticipant_wallpaperId_fkey" FOREIGN KEY ("wallpaperId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollVote" ADD CONSTRAINT "PollVote_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollVote" ADD CONSTRAINT "PollVote_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanAnswer" ADD CONSTRAINT "PlanAnswer_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanAnswer" ADD CONSTRAINT "PlanAnswer_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuickReply" ADD CONSTRAINT "QuickReply_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

