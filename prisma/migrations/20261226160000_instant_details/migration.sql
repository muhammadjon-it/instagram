-- Instants (R-136): интихоби одамон, ҳолати ҳар қабулкунанда, скриншот ва коллаж.
ALTER TYPE "NotificationKind" ADD VALUE 'INSTANT_SCREENSHOT';

ALTER TABLE "Instant" ADD COLUMN "collage" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "InstantRecipient" ADD COLUMN "viaClose" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "removedAt" TIMESTAMP(3),
ADD COLUMN "screenshotAt" TIMESTAMP(3);

UPDATE "InstantRecipient" r SET "viaClose" = true
FROM "Instant" i WHERE i."id" = r."instantId" AND i."audience" = 'CLOSE_FRIENDS';
