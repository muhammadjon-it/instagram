-- Файл ба як пост тааллуқ дорад, тартиб ва буридан дар худи файл аст (ADR-0032).

-- Агар як файл дар чанд пост бошад, интихоби дуруст номумкин аст: migration меистад.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "_MediaToPost" GROUP BY "A" HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'A media file is linked to several posts. Fix the data before this migration.';
  END IF;
END $$;

ALTER TABLE "Media"
  ADD COLUMN "postId" TEXT,
  ADD COLUMN "position" INTEGER,
  ADD COLUMN "cropX" DOUBLE PRECISION,
  ADD COLUMN "cropY" DOUBLE PRECISION,
  ADD COLUMN "cropZoom" DOUBLE PRECISION;

ALTER TABLE "Post"
  ADD COLUMN "aspect" DOUBLE PRECISION,
  ADD COLUMN "publishedAt" TIMESTAMP(3);

-- Тартиби пешина вақти боркунӣ буд.
UPDATE "Media" m
SET "postId" = l."B",
    "position" = o."position"
FROM "_MediaToPost" l
JOIN (
  SELECT x."A", (row_number() OVER (PARTITION BY x."B" ORDER BY y."createdAt", y."id") - 1)::int AS "position"
  FROM "_MediaToPost" x
  JOIN "Media" y ON y."id" = x."A"
) o ON o."A" = l."A"
WHERE m."id" = l."A";

UPDATE "Post" SET "publishedAt" = "createdAt" WHERE "state" IN ('PUBLISHED', 'ARCHIVED');

DROP TABLE "_MediaToPost";

CREATE UNIQUE INDEX "Media_postId_position_key" ON "Media"("postId", "position");
CREATE INDEX "Post_authorId_publishedAt_id_idx" ON "Post"("authorId", "publishedAt", "id");

ALTER TABLE "Media" ADD CONSTRAINT "Media_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;
