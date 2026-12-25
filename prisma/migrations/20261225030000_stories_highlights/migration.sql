-- CreateEnum
CREATE TYPE "StoryAudience" AS ENUM ('ALL', 'CLOSE_FRIENDS');

-- CreateEnum
CREATE TYPE "StoryElementKind" AS ENUM ('POLL', 'QUESTION', 'SLIDER', 'LINK', 'MENTION');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationKind" ADD VALUE 'STORY_LIKE';
ALTER TYPE "NotificationKind" ADD VALUE 'STORY_MENTION';

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "storyId" TEXT;

-- AlterTable
ALTER TABLE "Story" ADD COLUMN     "audience" "StoryAudience" NOT NULL DEFAULT 'ALL',
ADD COLUMN     "postId" TEXT,
ADD COLUMN     "publishedAt" TIMESTAMP(3),
ALTER COLUMN "mediaId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "StoryElement" (
    "id" TEXT NOT NULL,
    "storyId" TEXT NOT NULL,
    "kind" "StoryElementKind" NOT NULL,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "accountId" TEXT,

    CONSTRAINT "StoryElement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoryAnswer" (
    "id" TEXT NOT NULL,
    "elementId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "slot" TEXT NOT NULL DEFAULT '',
    "choice" INTEGER,
    "value" INTEGER,
    "text" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoryAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoryView" (
    "storyId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "likedAt" TIMESTAMP(3),

    CONSTRAINT "StoryView_pkey" PRIMARY KEY ("storyId","accountId")
);

-- CreateTable
CREATE TABLE "CloseFriend" (
    "ownerId" TEXT NOT NULL,
    "friendId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CloseFriend_pkey" PRIMARY KEY ("ownerId","friendId")
);

-- CreateTable
CREATE TABLE "Highlight" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "coverStoryId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Highlight_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HighlightItem" (
    "highlightId" TEXT NOT NULL,
    "storyId" TEXT NOT NULL,

    CONSTRAINT "HighlightItem_pkey" PRIMARY KEY ("highlightId","storyId")
);

-- CreateIndex
CREATE INDEX "StoryElement_storyId_idx" ON "StoryElement"("storyId");

-- CreateIndex
CREATE INDEX "StoryElement_accountId_idx" ON "StoryElement"("accountId");

-- CreateIndex
CREATE INDEX "StoryAnswer_elementId_createdAt_id_idx" ON "StoryAnswer"("elementId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "StoryAnswer_accountId_idx" ON "StoryAnswer"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "StoryAnswer_elementId_accountId_slot_key" ON "StoryAnswer"("elementId", "accountId", "slot");

-- CreateIndex
CREATE INDEX "StoryView_accountId_idx" ON "StoryView"("accountId");

-- CreateIndex
CREATE INDEX "CloseFriend_friendId_idx" ON "CloseFriend"("friendId");

-- CreateIndex
CREATE INDEX "Highlight_accountId_createdAt_idx" ON "Highlight"("accountId", "createdAt");

-- CreateIndex
CREATE INDEX "Highlight_coverStoryId_idx" ON "Highlight"("coverStoryId");

-- CreateIndex
CREATE INDEX "HighlightItem_storyId_idx" ON "HighlightItem"("storyId");

-- CreateIndex
CREATE INDEX "Notification_storyId_idx" ON "Notification"("storyId");

-- CreateIndex
CREATE INDEX "Story_postId_idx" ON "Story"("postId");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Story" ADD CONSTRAINT "Story_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoryElement" ADD CONSTRAINT "StoryElement_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoryElement" ADD CONSTRAINT "StoryElement_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoryAnswer" ADD CONSTRAINT "StoryAnswer_elementId_fkey" FOREIGN KEY ("elementId") REFERENCES "StoryElement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoryAnswer" ADD CONSTRAINT "StoryAnswer_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoryView" ADD CONSTRAINT "StoryView_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoryView" ADD CONSTRAINT "StoryView_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloseFriend" ADD CONSTRAINT "CloseFriend_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloseFriend" ADD CONSTRAINT "CloseFriend_friendId_fkey" FOREIGN KEY ("friendId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Highlight" ADD CONSTRAINT "Highlight_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Highlight" ADD CONSTRAINT "Highlight_coverStoryId_fkey" FOREIGN KEY ("coverStoryId") REFERENCES "Story"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HighlightItem" ADD CONSTRAINT "HighlightItem_highlightId_fkey" FOREIGN KEY ("highlightId") REFERENCES "Highlight"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HighlightItem" ADD CONSTRAINT "HighlightItem_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Stories-и пешинаи нашршуда.
UPDATE "Story" SET "publishedAt" = "createdAt" WHERE "state" = 'PUBLISHED';
