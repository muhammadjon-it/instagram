CREATE TYPE "AccountType" AS ENUM ('PERSONAL', 'BUSINESS');
CREATE TYPE "Visibility" AS ENUM ('PUBLIC', 'PRIVATE');
CREATE TYPE "PublicationState" AS ENUM ('PROCESSING', 'PUBLISHED', 'FAILED', 'ARCHIVED');

CREATE TABLE "Account" (
  "id" TEXT NOT NULL, "username" TEXT NOT NULL, "email" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL, "accountType" "AccountType" NOT NULL DEFAULT 'PERSONAL',
  "visibility" "Visibility" NOT NULL DEFAULT 'PUBLIC', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Account_username_key" ON "Account"("username");
CREATE UNIQUE INDEX "Account_email_key" ON "Account"("email");
CREATE TABLE "Profile" (
  "id" TEXT NOT NULL, "accountId" TEXT NOT NULL, "displayName" TEXT, "bio" TEXT,
  "avatarMediaId" TEXT, "language" TEXT NOT NULL DEFAULT 'tg', CONSTRAINT "Profile_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Profile_accountId_key" ON "Profile"("accountId");
CREATE TABLE "Follow" (
  "id" TEXT NOT NULL, "followerId" TEXT NOT NULL, "followingId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ACCEPTED', CONSTRAINT "Follow_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Follow_followerId_followingId_key" ON "Follow"("followerId", "followingId");
CREATE TABLE "Media" (
  "id" TEXT NOT NULL, "ownerId" TEXT NOT NULL, "objectKey" TEXT NOT NULL, "mimeType" TEXT NOT NULL,
  "byteSize" BIGINT NOT NULL, "durationMs" INTEGER, "state" "PublicationState" NOT NULL DEFAULT 'PROCESSING',
  CONSTRAINT "Media_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Media_objectKey_key" ON "Media"("objectKey");
CREATE TABLE "Post" (
  "id" TEXT NOT NULL, "authorId" TEXT NOT NULL, "caption" TEXT,
  "state" "PublicationState" NOT NULL DEFAULT 'PROCESSING', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Post_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Post_authorId_createdAt_idx" ON "Post"("authorId", "createdAt");
CREATE TABLE "Story" (
  "id" TEXT NOT NULL, "authorId" TEXT NOT NULL, "mediaId" TEXT NOT NULL,
  "state" "PublicationState" NOT NULL DEFAULT 'PROCESSING', "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Story_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Reel" (
  "id" TEXT NOT NULL, "authorId" TEXT NOT NULL, "mediaId" TEXT NOT NULL,
  "state" "PublicationState" NOT NULL DEFAULT 'PROCESSING', CONSTRAINT "Reel_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Conversation" ("id" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Message" (
  "id" TEXT NOT NULL, "conversationId" TEXT NOT NULL, "senderId" TEXT NOT NULL,
  "clientMessageId" TEXT NOT NULL, "body" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Message_conversationId_senderId_clientMessageId_key" ON "Message"("conversationId", "senderId", "clientMessageId");
ALTER TABLE "Profile" ADD CONSTRAINT "Profile_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Follow" ADD CONSTRAINT "Follow_followerId_fkey" FOREIGN KEY ("followerId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Follow" ADD CONSTRAINT "Follow_followingId_fkey" FOREIGN KEY ("followingId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Media" ADD CONSTRAINT "Media_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Post" ADD CONSTRAINT "Post_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Story" ADD CONSTRAINT "Story_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Reel" ADD CONSTRAINT "Reel_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Message" ADD CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Message" ADD CONSTRAINT "Message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
