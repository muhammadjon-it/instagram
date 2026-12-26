-- CreateEnum
CREATE TYPE "LiveStatus" AS ENUM ('LIVE', 'ENDED');

-- CreateEnum
CREATE TYPE "LiveGuestStatus" AS ENUM ('INVITED', 'REQUESTED', 'JOINED', 'LEFT', 'REMOVED', 'DECLINED');

-- CreateEnum
CREATE TYPE "LiveCommentKind" AS ENUM ('COMMENT', 'QUESTION');

-- CreateEnum
CREATE TYPE "LiveRecordingState" AS ENUM ('RECORDING', 'PROCESSING', 'READY', 'FAILED');

-- AlterEnum
ALTER TYPE "CardKind" ADD VALUE 'LIVE';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationKind" ADD VALUE 'LIVE_STARTED';
ALTER TYPE "NotificationKind" ADD VALUE 'LIVE_INVITE';

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "liveId" TEXT;

-- CreateTable
CREATE TABLE "Live" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "title" TEXT,
    "audience" "StoryAudience" NOT NULL DEFAULT 'ALL',
    "status" "LiveStatus" NOT NULL DEFAULT 'LIVE',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "endReason" TEXT,
    "hearts" INTEGER NOT NULL DEFAULT 0,
    "commentsOff" BOOLEAN NOT NULL DEFAULT false,
    "pinnedCommentId" TEXT,
    "shownQuestionId" TEXT,
    "hostLostAt" TIMESTAMP(3),

    CONSTRAINT "Live_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveViewer" (
    "liveId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removedAt" TIMESTAMP(3),

    CONSTRAINT "LiveViewer_pkey" PRIMARY KEY ("liveId","accountId")
);

-- CreateTable
CREATE TABLE "LiveGuest" (
    "liveId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "status" "LiveGuestStatus" NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LiveGuest_pkey" PRIMARY KEY ("liveId","accountId")
);

-- CreateTable
CREATE TABLE "LiveComment" (
    "id" TEXT NOT NULL,
    "liveId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "kind" "LiveCommentKind" NOT NULL DEFAULT 'COMMENT',
    "body" TEXT NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "answeredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LiveComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveRecording" (
    "liveId" TEXT NOT NULL,
    "state" "LiveRecordingState" NOT NULL DEFAULT 'RECORDING',
    "parts" INTEGER NOT NULL DEFAULT 0,
    "incomplete" BOOLEAN NOT NULL DEFAULT false,
    "fileKey" TEXT,
    "durationMs" INTEGER,
    "size" BIGINT,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "LiveRecording_pkey" PRIMARY KEY ("liveId")
);

-- CreateIndex
CREATE INDEX "Live_ownerId_startedAt_idx" ON "Live"("ownerId", "startedAt");

-- CreateIndex
CREATE INDEX "Live_status_idx" ON "Live"("status");

-- CreateIndex
CREATE INDEX "LiveViewer_accountId_idx" ON "LiveViewer"("accountId");

-- CreateIndex
CREATE INDEX "LiveGuest_accountId_idx" ON "LiveGuest"("accountId");

-- CreateIndex
CREATE INDEX "LiveComment_liveId_kind_createdAt_idx" ON "LiveComment"("liveId", "kind", "createdAt");

-- CreateIndex
CREATE INDEX "LiveComment_authorId_idx" ON "LiveComment"("authorId");

-- CreateIndex
CREATE INDEX "LiveRecording_expiresAt_idx" ON "LiveRecording"("expiresAt");

-- CreateIndex
CREATE INDEX "Notification_liveId_idx" ON "Notification"("liveId");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_liveId_fkey" FOREIGN KEY ("liveId") REFERENCES "Live"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Live" ADD CONSTRAINT "Live_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveViewer" ADD CONSTRAINT "LiveViewer_liveId_fkey" FOREIGN KEY ("liveId") REFERENCES "Live"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveViewer" ADD CONSTRAINT "LiveViewer_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveGuest" ADD CONSTRAINT "LiveGuest_liveId_fkey" FOREIGN KEY ("liveId") REFERENCES "Live"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveGuest" ADD CONSTRAINT "LiveGuest_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveComment" ADD CONSTRAINT "LiveComment_liveId_fkey" FOREIGN KEY ("liveId") REFERENCES "Live"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveComment" ADD CONSTRAINT "LiveComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveRecording" ADD CONSTRAINT "LiveRecording_liveId_fkey" FOREIGN KEY ("liveId") REFERENCES "Live"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Як ҳисоб дар як вақт танҳо як эфир (015-AC4)
CREATE UNIQUE INDEX "Live_one_active" ON "Live"("ownerId") WHERE "status" = 'LIVE';
