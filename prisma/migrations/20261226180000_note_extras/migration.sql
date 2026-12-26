-- Note бо мусиқӣ, ҷой, стикер ва ранг (R-115)
ALTER TABLE "Note" ADD COLUMN "audioId" TEXT,
ADD COLUMN "place" TEXT,
ADD COLUMN "sticker" TEXT,
ADD COLUMN "color" TEXT;

CREATE INDEX "Note_audioId_idx" ON "Note"("audioId");

ALTER TABLE "Note" ADD CONSTRAINT "Note_audioId_fkey" FOREIGN KEY ("audioId") REFERENCES "Audio"("id") ON DELETE SET NULL ON UPDATE CASCADE;
