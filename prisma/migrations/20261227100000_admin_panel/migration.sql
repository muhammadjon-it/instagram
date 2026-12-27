-- CreateEnum
CREATE TYPE "AccountRole" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "AdminActionKind" AS ENUM ('DISMISS', 'HIDE', 'RESTORE', 'BAN', 'UNBAN');

-- AlterEnum
ALTER TYPE "CommentState" ADD VALUE 'HIDDEN';

-- AlterEnum
ALTER TYPE "NotificationKind" ADD VALUE 'CONTENT_REMOVED';

-- AlterEnum
ALTER TYPE "PublicationState" ADD VALUE 'HIDDEN';

-- AlterEnum
ALTER TYPE "AccountState" ADD VALUE 'BANNED';

-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "role" "AccountRole" NOT NULL DEFAULT 'USER';

-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "resolvedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "AdminAction" (
    "id" TEXT NOT NULL,
    "kind" "AdminActionKind" NOT NULL,
    "adminId" TEXT,
    "adminName" TEXT NOT NULL,
    "accountId" TEXT,
    "accountName" TEXT NOT NULL,
    "targetKind" "ReportKind",
    "targetId" TEXT,
    "reason" "ReportReason",
    "before" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdminAction_createdAt_id_idx" ON "AdminAction"("createdAt", "id");

-- CreateIndex
CREATE INDEX "AdminAction_accountId_idx" ON "AdminAction"("accountId");

-- CreateIndex
CREATE INDEX "AdminAction_adminId_idx" ON "AdminAction"("adminId");

-- CreateIndex
CREATE INDEX "AdminAction_targetKind_targetId_idx" ON "AdminAction"("targetKind", "targetId");

-- CreateIndex
CREATE INDEX "Report_kind_targetId_idx" ON "Report"("kind", "targetId");

-- CreateIndex
CREATE INDEX "Report_resolvedAt_idx" ON "Report"("resolvedAt");

-- AddForeignKey
ALTER TABLE "AdminAction" ADD CONSTRAINT "AdminAction_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminAction" ADD CONSTRAINT "AdminAction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

