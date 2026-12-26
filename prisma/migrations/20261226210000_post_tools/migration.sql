-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "slideText" TEXT;

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "gridX" INTEGER,
ADD COLUMN     "gridY" INTEGER,
ADD COLUMN     "repostsOff" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Comment" ADD COLUMN     "editedAt" TIMESTAMP(3);

