-- Note бо мусиқӣ, ҷой, стикер ва ранг (R-115)
ALTER TABLE "Note" ADD COLUMN IF NOT EXISTS "audioId" TEXT,
ADD COLUMN IF NOT EXISTS "place" TEXT,
ADD COLUMN "sticker" TEXT,
ADD COLUMN IF NOT EXISTS "color" TEXT;

-- Дар компютере, ки 20261226230000_note_media пештар гузаштааст, ранг ҳатмӣ буд.
ALTER TABLE "Note" ALTER COLUMN "color" DROP NOT NULL, ALTER COLUMN "color" DROP DEFAULT;
UPDATE "Note" SET "color" = NULL WHERE "color" = 'default';

CREATE INDEX IF NOT EXISTS "Note_audioId_idx" ON "Note"("audioId");

ALTER TABLE "Note" DROP CONSTRAINT IF EXISTS "Note_audioId_fkey";
ALTER TABLE "Note" ADD CONSTRAINT "Note_audioId_fkey" FOREIGN KEY ("audioId") REFERENCES "Audio"("id") ON DELETE SET NULL ON UPDATE CASCADE;
