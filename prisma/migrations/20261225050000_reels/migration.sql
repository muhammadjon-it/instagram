-- CreateEnum
CREATE TYPE "PostKind" AS ENUM ('POST', 'REEL');

-- CreateEnum
CREATE TYPE "Topic" AS ENUM ('PHOTOGRAPHY', 'TECHNOLOGY', 'SPORTS', 'GAMING', 'CARS', 'FOOD', 'TRAVEL', 'FITNESS', 'FASHION', 'MUSIC', 'EDUCATION', 'ART', 'COMEDY', 'ANIMALS', 'NATURE');

-- CreateEnum
CREATE TYPE "AudioKind" AS ENUM ('ORIGINAL', 'UPLOAD');

-- CreateEnum
CREATE TYPE "PreferenceKind" AS ENUM ('INTERESTED', 'NOT_INTERESTED');

-- AlterEnum
ALTER TYPE "CardKind" ADD VALUE 'REEL';

-- AlterEnum
ALTER TYPE "PublicationState" ADD VALUE 'DRAFT';

-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "privateSince" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "posterKey" TEXT;

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "allowDownload" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "allowRemix" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "audioId" TEXT,
ADD COLUMN     "inFeed" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "kind" "PostKind" NOT NULL DEFAULT 'POST',
ADD COLUMN     "remixOfId" TEXT;

-- Reel-ҳои мавҷуда ба Post мегузаранд: ҳамон ID, вақт, ҳолат ва маҳкамӣ (ADR-0033, ADR-0038).
-- Онҳо пештар дар лента набуданд, пас inFeed = false.
DO $$
DECLARE total integer; moved integer; linked integer;
BEGIN
  SELECT count(*) INTO total FROM "Reel";

  INSERT INTO "Post" ("id", "authorId", "kind", "state", "createdAt", "publishedAt", "pinnedAt", "inFeed")
  SELECT "id", "authorId", 'REEL', "state", "createdAt",
    CASE WHEN "state" IN ('PUBLISHED', 'ARCHIVED') THEN "createdAt" END, "pinnedAt", false
  FROM "Reel";
  GET DIAGNOSTICS moved = ROW_COUNT;

  UPDATE "Media" m SET "postId" = r."id", "position" = 0
  FROM "Reel" r WHERE m."id" = r."mediaId" AND m."postId" IS NULL;
  GET DIAGNOSTICS linked = ROW_COUNT;

  -- Хато ҳамаи ин файлро бармегардонад: ҷадвали Reel бетағйир мемонад.
  IF moved <> total OR linked <> total THEN
    RAISE EXCEPTION 'Reel: % rows, moved %, files %', total, moved, linked;
  END IF;
END $$;

DROP TABLE "Reel";

-- Ҳисобҳои ҳозир пӯшида: ҳисоби 24 соат аз ҳамин лаҳза сар мешавад.
UPDATE "Account" SET "privateSince" = CURRENT_TIMESTAMP WHERE "visibility" = 'PRIVATE';

-- CreateTable
CREATE TABLE "ReelEdit" (
    "postId" TEXT NOT NULL,
    "trimStartMs" INTEGER NOT NULL DEFAULT 0,
    "trimEndMs" INTEGER,
    "coverAtMs" INTEGER NOT NULL DEFAULT 0,
    "coverMediaId" TEXT,
    "audioStartMs" INTEGER NOT NULL DEFAULT 0,
    "withAudio" BOOLEAN NOT NULL DEFAULT false,
    "videoVolume" INTEGER NOT NULL DEFAULT 100,
    "audioVolume" INTEGER NOT NULL DEFAULT 100,

    CONSTRAINT "ReelEdit_pkey" PRIMARY KEY ("postId")
);

-- CreateTable
CREATE TABLE "Audio" (
    "id" TEXT NOT NULL,
    "kind" "AudioKind" NOT NULL,
    "title" TEXT,
    "ownerId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "sourcePostId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Audio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedAudio" (
    "accountId" TEXT NOT NULL,
    "audioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedAudio_pkey" PRIMARY KEY ("accountId","audioId")
);

-- CreateTable
CREATE TABLE "PostTopic" (
    "postId" TEXT NOT NULL,
    "topic" "Topic" NOT NULL,

    CONSTRAINT "PostTopic_pkey" PRIMARY KEY ("postId","topic")
);

-- CreateTable
CREATE TABLE "PostView" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "watchedMs" INTEGER NOT NULL DEFAULT 0,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "historyHidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostView_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PostPreference" (
    "accountId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "kind" "PreferenceKind" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostPreference_pkey" PRIMARY KEY ("accountId","postId")
);

-- CreateTable
CREATE TABLE "SuggestionBlock" (
    "ownerId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SuggestionBlock_pkey" PRIMARY KEY ("ownerId","targetId")
);

-- CreateTable
CREATE TABLE "ShareMark" (
    "accountId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShareMark_pkey" PRIMARY KEY ("accountId","postId")
);

-- CreateIndex
CREATE INDEX "ReelEdit_coverMediaId_idx" ON "ReelEdit"("coverMediaId");

-- CreateIndex
CREATE UNIQUE INDEX "Audio_mediaId_key" ON "Audio"("mediaId");

-- CreateIndex
CREATE UNIQUE INDEX "Audio_sourcePostId_key" ON "Audio"("sourcePostId");

-- CreateIndex
CREATE INDEX "Audio_ownerId_idx" ON "Audio"("ownerId");

-- CreateIndex
CREATE INDEX "SavedAudio_accountId_createdAt_idx" ON "SavedAudio"("accountId", "createdAt");

-- CreateIndex
CREATE INDEX "SavedAudio_audioId_idx" ON "SavedAudio"("audioId");

-- CreateIndex
CREATE INDEX "PostTopic_topic_idx" ON "PostTopic"("topic");

-- CreateIndex
CREATE INDEX "PostView_accountId_postId_createdAt_idx" ON "PostView"("accountId", "postId", "createdAt");

-- CreateIndex
CREATE INDEX "PostView_accountId_createdAt_idx" ON "PostView"("accountId", "createdAt");

-- CreateIndex
CREATE INDEX "PostView_postId_createdAt_idx" ON "PostView"("postId", "createdAt");

-- CreateIndex
CREATE INDEX "PostPreference_postId_idx" ON "PostPreference"("postId");

-- CreateIndex
CREATE INDEX "SuggestionBlock_targetId_idx" ON "SuggestionBlock"("targetId");

-- CreateIndex
CREATE INDEX "ShareMark_postId_idx" ON "ShareMark"("postId");

-- CreateIndex
CREATE UNIQUE INDEX "Media_posterKey_key" ON "Media"("posterKey");

-- CreateIndex
CREATE INDEX "Post_kind_state_publishedAt_id_idx" ON "Post"("kind", "state", "publishedAt", "id");

-- CreateIndex
CREATE INDEX "Post_remixOfId_idx" ON "Post"("remixOfId");

-- CreateIndex
CREATE INDEX "Post_audioId_idx" ON "Post"("audioId");

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_remixOfId_fkey" FOREIGN KEY ("remixOfId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_audioId_fkey" FOREIGN KEY ("audioId") REFERENCES "Audio"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReelEdit" ADD CONSTRAINT "ReelEdit_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReelEdit" ADD CONSTRAINT "ReelEdit_coverMediaId_fkey" FOREIGN KEY ("coverMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Audio" ADD CONSTRAINT "Audio_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Audio" ADD CONSTRAINT "Audio_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Audio" ADD CONSTRAINT "Audio_sourcePostId_fkey" FOREIGN KEY ("sourcePostId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedAudio" ADD CONSTRAINT "SavedAudio_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedAudio" ADD CONSTRAINT "SavedAudio_audioId_fkey" FOREIGN KEY ("audioId") REFERENCES "Audio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostTopic" ADD CONSTRAINT "PostTopic_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostView" ADD CONSTRAINT "PostView_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostView" ADD CONSTRAINT "PostView_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostPreference" ADD CONSTRAINT "PostPreference_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostPreference" ADD CONSTRAINT "PostPreference_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuggestionBlock" ADD CONSTRAINT "SuggestionBlock_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuggestionBlock" ADD CONSTRAINT "SuggestionBlock_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShareMark" ADD CONSTRAINT "ShareMark_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShareMark" ADD CONSTRAINT "ShareMark_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;
