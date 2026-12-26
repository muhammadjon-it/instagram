-- AlterEnum
ALTER TYPE "CardKind" ADD VALUE 'NOTE';

-- AlterTable
ALTER TABLE "Restriction" ADD COLUMN     "mutedNotes" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "noteAudience" "NoteAudience" NOT NULL DEFAULT 'FRIENDS',
ADD COLUMN     "noteListId" TEXT;

-- AlterTable
ALTER TABLE "Note" ADD COLUMN IF NOT EXISTS "audioId" TEXT,
ADD COLUMN     "audioStartMs" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "color" TEXT NOT NULL DEFAULT 'default',
ADD COLUMN     "gif" TEXT;

-- CreateTable
CREATE TABLE "NoteLike" (
    "noteId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NoteLike_pkey" PRIMARY KEY ("noteId","accountId")
);

-- CreateTable
CREATE TABLE "GifPick" (
    "accountId" TEXT NOT NULL,
    "gif" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3),
    "favoriteAt" TIMESTAMP(3),

    CONSTRAINT "GifPick_pkey" PRIMARY KEY ("accountId","gif")
);

-- CreateIndex
CREATE INDEX "NoteLike_accountId_idx" ON "NoteLike"("accountId");

-- CreateIndex
CREATE INDEX "GifPick_gif_idx" ON "GifPick"("gif");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Note_audioId_idx" ON "Note"("audioId");

-- AddForeignKey
ALTER TABLE "Note" DROP CONSTRAINT IF EXISTS "Note_audioId_fkey";
ALTER TABLE "Note" ADD CONSTRAINT "Note_audioId_fkey" FOREIGN KEY ("audioId") REFERENCES "Audio"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoteLike" ADD CONSTRAINT "NoteLike_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "Note"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoteLike" ADD CONSTRAINT "NoteLike_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GifPick" ADD CONSTRAINT "GifPick_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
