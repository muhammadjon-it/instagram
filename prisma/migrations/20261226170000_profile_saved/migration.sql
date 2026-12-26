-- CreateEnum
CREATE TYPE "TagPolicy" AS ENUM ('EVERYONE', 'FOLLOWING', 'NOBODY');

-- AlterEnum
ALTER TYPE "NotificationKind" ADD VALUE 'SAVE_REMINDER';

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "gridOrder" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "songId" TEXT,
ADD COLUMN     "songStartMs" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "tagApproval" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "tagPolicy" "TagPolicy" NOT NULL DEFAULT 'EVERYONE';

-- AlterTable
ALTER TABLE "Save" ADD COLUMN     "note" TEXT,
ADD COLUMN     "remindAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "PostPerson" ADD COLUMN     "approved" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "onGrid" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Profile_songId_idx" ON "Profile"("songId");

-- CreateIndex
CREATE INDEX "Save_remindAt_idx" ON "Save"("remindAt");

-- AddForeignKey
ALTER TABLE "Profile" ADD CONSTRAINT "Profile_songId_fkey" FOREIGN KEY ("songId") REFERENCES "Audio"("id") ON DELETE SET NULL ON UPDATE CASCADE;

