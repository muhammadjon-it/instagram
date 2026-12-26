-- Нусхаи файлҳо дар база: дар ҳостинг диск баъди аз нав сар шудан холӣ мешавад (docs/deploy.md).
CREATE TABLE "StoredFile" (
    "key" TEXT NOT NULL,
    "part" INTEGER NOT NULL,
    "bytes" BYTEA NOT NULL,

    CONSTRAINT "StoredFile_pkey" PRIMARY KEY ("key", "part")
);

-- Аксу видео аллакай фишурда шудаанд.
ALTER TABLE "StoredFile" ALTER COLUMN "bytes" SET STORAGE EXTERNAL;
