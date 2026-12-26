-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "adminId" TEXT,
ADD COLUMN     "avatarMediaId" TEXT,
ADD COLUMN     "isGroup" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "title" TEXT;

-- AlterTable
ALTER TABLE "ConversationParticipant" ADD COLUMN     "addedById" TEXT,
ADD COLUMN     "leftSeq" INTEGER;

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "event" JSONB;

-- CreateIndex
CREATE INDEX "Conversation_avatarMediaId_idx" ON "Conversation"("avatarMediaId");

-- CreateIndex
CREATE INDEX "Conversation_adminId_idx" ON "Conversation"("adminId");

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_avatarMediaId_fkey" FOREIGN KEY ("avatarMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

