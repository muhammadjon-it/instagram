-- AlterEnum
ALTER TYPE "StoryAudience" ADD VALUE 'LIST';

-- AlterEnum
ALTER TYPE "NoteAudience" ADD VALUE 'LIST';

-- AlterTable
ALTER TABLE "Story" ADD COLUMN     "listId" TEXT;

-- AlterTable
ALTER TABLE "Note" ADD COLUMN     "commentsOn" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "listId" TEXT,
ADD COLUMN IF NOT EXISTS "place" TEXT;

-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "isChannel" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Instant" ADD COLUMN     "listId" TEXT;

-- CreateTable
CREATE TABLE "PeopleList" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PeopleList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PeopleListMember" (
    "listId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,

    CONSTRAINT "PeopleListMember_pkey" PRIMARY KEY ("listId","accountId")
);

-- CreateTable
CREATE TABLE "StoryHidden" (
    "ownerId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,

    CONSTRAINT "StoryHidden_pkey" PRIMARY KEY ("ownerId","targetId")
);

-- CreateTable
CREATE TABLE "NoteComment" (
    "id" TEXT NOT NULL,
    "noteId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NoteComment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PeopleList_ownerId_idx" ON "PeopleList"("ownerId");

-- CreateIndex
CREATE INDEX "PeopleListMember_accountId_idx" ON "PeopleListMember"("accountId");

-- CreateIndex
CREATE INDEX "StoryHidden_targetId_idx" ON "StoryHidden"("targetId");

-- CreateIndex
CREATE INDEX "NoteComment_noteId_createdAt_idx" ON "NoteComment"("noteId", "createdAt");

-- CreateIndex
CREATE INDEX "NoteComment_accountId_idx" ON "NoteComment"("accountId");

-- CreateIndex
CREATE INDEX "Story_listId_idx" ON "Story"("listId");

-- CreateIndex
CREATE INDEX "Note_listId_idx" ON "Note"("listId");

-- AddForeignKey
ALTER TABLE "Story" ADD CONSTRAINT "Story_listId_fkey" FOREIGN KEY ("listId") REFERENCES "PeopleList"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeopleList" ADD CONSTRAINT "PeopleList_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeopleListMember" ADD CONSTRAINT "PeopleListMember_listId_fkey" FOREIGN KEY ("listId") REFERENCES "PeopleList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeopleListMember" ADD CONSTRAINT "PeopleListMember_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoryHidden" ADD CONSTRAINT "StoryHidden_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoryHidden" ADD CONSTRAINT "StoryHidden_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Note" ADD CONSTRAINT "Note_listId_fkey" FOREIGN KEY ("listId") REFERENCES "PeopleList"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoteComment" ADD CONSTRAINT "NoteComment_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "Note"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoteComment" ADD CONSTRAINT "NoteComment_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE NOT VALID;

-- AddForeignKey
ALTER TABLE "Instant" ADD CONSTRAINT "Instant_listId_fkey" FOREIGN KEY ("listId") REFERENCES "PeopleList"("id") ON DELETE SET NULL ON UPDATE CASCADE;

