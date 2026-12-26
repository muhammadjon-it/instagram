-- CreateEnum
CREATE TYPE "DraftKind" AS ENUM ('POST', 'STORY');

-- AlterEnum
ALTER TYPE "AudioKind" ADD VALUE 'LIBRARY';

-- AlterEnum
ALTER TYPE "NotificationKind" ADD VALUE 'POST_TAG';

-- AlterEnum
ALTER TYPE "StoryElementKind" ADD VALUE 'STICKER';

-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "verifiedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "draftId" TEXT;

-- AlterTable
ALTER TABLE "Post"
ADD COLUMN     "audioStartMs" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "place" TEXT;

-- AlterTable
ALTER TABLE "Story" ADD COLUMN     "audioId" TEXT,
ADD COLUMN     "audioStartMs" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "Draft" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" "DraftKind" NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Draft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PostPerson" (
    "postId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "mediaId" TEXT,
    "x" DOUBLE PRECISION,
    "y" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostPerson_pkey" PRIMARY KEY ("postId","accountId")
);

-- CreateIndex
CREATE INDEX "Draft_accountId_updatedAt_idx" ON "Draft"("accountId", "updatedAt");

-- CreateIndex
CREATE INDEX "PostPerson_accountId_createdAt_idx" ON "PostPerson"("accountId", "createdAt");

-- CreateIndex
CREATE INDEX "Media_draftId_idx" ON "Media"("draftId");

-- CreateIndex
CREATE INDEX "Post_place_idx" ON "Post"("place");

-- CreateIndex
CREATE INDEX "Story_audioId_idx" ON "Story"("audioId");

-- AddForeignKey
ALTER TABLE "Media" ADD CONSTRAINT "Media_draftId_fkey" FOREIGN KEY ("draftId") REFERENCES "Draft"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Story" ADD CONSTRAINT "Story_audioId_fkey" FOREIGN KEY ("audioId") REFERENCES "Audio"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Draft" ADD CONSTRAINT "Draft_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostPerson" ADD CONSTRAINT "PostPerson_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostPerson" ADD CONSTRAINT "PostPerson_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

