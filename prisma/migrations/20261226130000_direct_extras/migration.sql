-- CreateEnum
CREATE TYPE "ChatTheme" AS ENUM ('LIGHT', 'DARK');

-- CreateEnum
CREATE TYPE "ScheduledState" AS ENUM ('WAITING', 'FAILED');

-- AlterTable
ALTER TABLE "ConversationParticipant" ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "mutedUntil" TIMESTAMP(3),
ADD COLUMN     "pinnedAt" TIMESTAMP(3),
ADD COLUMN     "theme" "ChatTheme";

-- CreateTable
CREATE TABLE "ScheduledMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "sendAt" TIMESTAMP(3) NOT NULL,
    "state" "ScheduledState" NOT NULL DEFAULT 'WAITING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScheduledMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Instant" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "caption" TEXT,
    "audience" "NoteAudience" NOT NULL DEFAULT 'FRIENDS',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Instant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstantRecipient" (
    "instantId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3),

    CONSTRAINT "InstantRecipient_pkey" PRIMARY KEY ("instantId","accountId")
);

-- CreateIndex
CREATE INDEX "ScheduledMessage_state_sendAt_idx" ON "ScheduledMessage"("state", "sendAt");

-- CreateIndex
CREATE INDEX "ScheduledMessage_senderId_conversationId_idx" ON "ScheduledMessage"("senderId", "conversationId");

-- CreateIndex
CREATE INDEX "ScheduledMessage_conversationId_idx" ON "ScheduledMessage"("conversationId");

-- CreateIndex
CREATE UNIQUE INDEX "Instant_mediaId_key" ON "Instant"("mediaId");

-- CreateIndex
CREATE INDEX "Instant_accountId_createdAt_idx" ON "Instant"("accountId", "createdAt");

-- CreateIndex
CREATE INDEX "Instant_createdAt_idx" ON "Instant"("createdAt");

-- CreateIndex
CREATE INDEX "InstantRecipient_accountId_openedAt_idx" ON "InstantRecipient"("accountId", "openedAt");

-- AddForeignKey
ALTER TABLE "ScheduledMessage" ADD CONSTRAINT "ScheduledMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduledMessage" ADD CONSTRAINT "ScheduledMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Instant" ADD CONSTRAINT "Instant_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Instant" ADD CONSTRAINT "Instant_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstantRecipient" ADD CONSTRAINT "InstantRecipient_instantId_fkey" FOREIGN KEY ("instantId") REFERENCES "Instant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstantRecipient" ADD CONSTRAINT "InstantRecipient_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

