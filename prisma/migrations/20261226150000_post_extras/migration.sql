-- Иловаҳои пост (018).

-- CreateEnum
CREATE TYPE "CommentAudience" AS ENUM ('EVERYONE', 'FOLLOWERS', 'FOLLOWING');

-- CreateEnum
CREATE TYPE "InviteStatus" AS ENUM ('PENDING', 'ACCEPTED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationKind" ADD VALUE 'COLLAB_INVITE';
ALTER TYPE "NotificationKind" ADD VALUE 'COLLAB_ACCEPTED';
ALTER TYPE "NotificationKind" ADD VALUE 'COLLECTION_INVITE';

-- AlterEnum
ALTER TYPE "PublicationState" ADD VALUE 'SCHEDULED';

-- DropForeignKey
ALTER TABLE "CollectionItem" DROP CONSTRAINT "CollectionItem_collectionId_accountId_fkey";

-- DropIndex
DROP INDEX "Collection_id_accountId_key";

-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "alt" TEXT;

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "aiLabel" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "audioFailed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "audioQueuedAt" TIMESTAMP(3),
ADD COLUMN     "commentAudience" "CommentAudience" NOT NULL DEFAULT 'EVERYONE',
ADD COLUMN     "nextAudio" JSONB,
ADD COLUMN     "publishAt" TIMESTAMP(3),
ADD COLUMN     "soundOff" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Comment" ADD COLUMN     "sticker" TEXT;

-- AlterTable
ALTER TABLE "Story" ADD COLUMN     "aiLabel" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "CollectionMember" (
    "collectionId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "status" "InviteStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CollectionMember_pkey" PRIMARY KEY ("collectionId","accountId")
);

-- CreateTable
CREATE TABLE "PostCollaborator" (
    "postId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "status" "InviteStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostCollaborator_pkey" PRIMARY KEY ("postId","accountId")
);

-- CreateIndex
CREATE INDEX "CollectionMember_accountId_status_idx" ON "CollectionMember"("accountId", "status");

-- CreateIndex
CREATE INDEX "PostCollaborator_accountId_status_idx" ON "PostCollaborator"("accountId", "status");

-- CreateIndex
CREATE INDEX "Post_state_publishAt_idx" ON "Post"("state", "publishAt");

-- CreateIndex
CREATE INDEX "Post_audioQueuedAt_idx" ON "Post"("audioQueuedAt");

-- AddForeignKey
ALTER TABLE "CollectionItem" ADD CONSTRAINT "CollectionItem_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionMember" ADD CONSTRAINT "CollectionMember_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionMember" ADD CONSTRAINT "CollectionMember_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostCollaborator" ADD CONSTRAINT "PostCollaborator_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostCollaborator" ADD CONSTRAINT "PostCollaborator_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

