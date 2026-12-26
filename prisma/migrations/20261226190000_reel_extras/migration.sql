-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "allowTemplate" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "trial" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ReelEdit" ADD COLUMN     "subtitles" JSONB;

-- CreateTable
CREATE TABLE "ReelClip" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "mediaId" TEXT NOT NULL,
    "startMs" INTEGER NOT NULL,
    "endMs" INTEGER NOT NULL,
    "speed" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "transition" TEXT NOT NULL DEFAULT 'CUT',

    CONSTRAINT "ReelClip_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReelClip_mediaId_key" ON "ReelClip"("mediaId");

-- CreateIndex
CREATE UNIQUE INDEX "ReelClip_postId_position_key" ON "ReelClip"("postId", "position");

-- AddForeignKey
ALTER TABLE "ReelClip" ADD CONSTRAINT "ReelClip_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReelClip" ADD CONSTRAINT "ReelClip_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;

