-- AlterEnum
ALTER TYPE "NotificationKind" ADD VALUE 'COUNTDOWN';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "StoryElementKind" ADD VALUE 'QUIZ';
ALTER TYPE "StoryElementKind" ADD VALUE 'COUNTDOWN';
ALTER TYPE "StoryElementKind" ADD VALUE 'ADD_YOURS';
ALTER TYPE "StoryElementKind" ADD VALUE 'TEXT';
ALTER TYPE "StoryElementKind" ADD VALUE 'DRAW';

-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "effect" TEXT;

-- AlterTable
ALTER TABLE "StoryElement" ADD COLUMN     "chainId" TEXT;

-- AlterTable
ALTER TABLE "StoryView" ADD COLUMN     "watched" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "StoryChain" (
    "id" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoryChain_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoryReminder" (
    "elementId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoryReminder_pkey" PRIMARY KEY ("elementId","accountId")
);

-- CreateIndex
CREATE INDEX "StoryReminder_at_idx" ON "StoryReminder"("at");

-- CreateIndex
CREATE INDEX "StoryReminder_accountId_idx" ON "StoryReminder"("accountId");

-- CreateIndex
CREATE INDEX "StoryElement_chainId_idx" ON "StoryElement"("chainId");

-- AddForeignKey
ALTER TABLE "StoryElement" ADD CONSTRAINT "StoryElement_chainId_fkey" FOREIGN KEY ("chainId") REFERENCES "StoryChain"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoryReminder" ADD CONSTRAINT "StoryReminder_elementId_fkey" FOREIGN KEY ("elementId") REFERENCES "StoryElement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoryReminder" ADD CONSTRAINT "StoryReminder_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

