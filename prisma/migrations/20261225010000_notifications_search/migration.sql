-- Огоҳиномаҳо, ҳештегҳо ва таърихи ҷустуҷӯ (007).

-- CreateEnum
CREATE TYPE "NotificationKind" AS ENUM ('LIKE', 'COMMENT', 'REPLY', 'COMMENT_LIKE', 'MENTION', 'REPOST', 'FOLLOW', 'FOLLOW_REQUEST', 'FOLLOW_ACCEPTED');

-- CreateEnum
CREATE TYPE "SearchKind" AS ENUM ('ACCOUNT', 'POST', 'TAG');

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "kind" "NotificationKind" NOT NULL,
    "targetKey" TEXT NOT NULL DEFAULT '',
    "postId" TEXT,
    "commentId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PostTag" (
    "postId" TEXT NOT NULL,
    "tag" TEXT NOT NULL,

    CONSTRAINT "PostTag_pkey" PRIMARY KEY ("postId","tag")
);

-- CreateTable
CREATE TABLE "SearchHistory" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" "SearchKind" NOT NULL,
    "targetKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SearchHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Notification_recipientId_createdAt_id_idx" ON "Notification"("recipientId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "Notification_actorId_idx" ON "Notification"("actorId");

-- CreateIndex
CREATE INDEX "Notification_postId_idx" ON "Notification"("postId");

-- CreateIndex
CREATE INDEX "Notification_commentId_idx" ON "Notification"("commentId");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_recipientId_actorId_kind_targetKey_key" ON "Notification"("recipientId", "actorId", "kind", "targetKey");

-- CreateIndex
CREATE INDEX "PostTag_tag_idx" ON "PostTag"("tag");

-- CreateIndex
CREATE INDEX "SearchHistory_accountId_createdAt_idx" ON "SearchHistory"("accountId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SearchHistory_accountId_kind_targetKey_key" ON "SearchHistory"("accountId", "kind", "targetKey");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "Comment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostTag" ADD CONSTRAINT "PostTag_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SearchHistory" ADD CONSTRAINT "SearchHistory_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Ҳарфи хурд. Ҳарфҳои кириллӣ ошкоро навишта шудаанд, то натиҷа ба забони танзими база вобаста набошад.
CREATE FUNCTION search_case(value TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT translate(lower(value),
    'АБВГҒДЕЁЖЗИӢЙКҚЛМНОПРСТУӮФХҲЧҶЦШЩЪЫЬЭЮЯ',
    'абвгғдеёжзиӣйкқлмнопрстуӯфхҳчҷцшщъыьэюя')
$$;

-- Калиди ҷустуҷӯи ном: «Муҳаммадҷон», «Мухаммадчон» ва «Muhammadjon» як калид доранд (R-057).
CREATE FUNCTION search_key(value TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT
    replace(replace(replace(replace(replace(replace(replace(
    replace(replace(replace(replace(replace(replace(
      translate(search_case(btrim(value)),
        'абвгғдезиӣйкқлмнопрстуӯфхҳҷчжыэъь''’',
        'abvggdeziiykklmnoprstuufhhjjjie'),
      'ё', 'yo'), 'ю', 'yu'), 'я', 'ya'), 'ш', 'sh'), 'щ', 'sh'), 'ц', 'ts'),
      'dzh', 'j'), 'dj', 'j'), 'zh', 'j'), 'ch', 'j'), 'kh', 'h'), 'gh', 'g'), 'q', 'k')
$$;

-- Ҳештегҳои постҳои пешина.
INSERT INTO "PostTag" ("postId", "tag")
SELECT DISTINCT p."id", search_case(m[1])
FROM "Post" p, regexp_matches(p."caption", '(?<![\w&/.])#(\w+)', 'g') AS m
WHERE length(m[1]) <= 100;
