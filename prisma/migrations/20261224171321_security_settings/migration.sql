-- CreateEnum
CREATE TYPE "AccountState" AS ENUM ('ACTIVE', 'DEACTIVATED', 'DELETING', 'DELETED');

-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "deleteAt" TIMESTAMP(3),
ADD COLUMN     "state" "AccountState" NOT NULL DEFAULT 'ACTIVE';

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "activeStatus" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "mutedNotifications" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "theme" TEXT NOT NULL DEFAULT 'LIGHT',
ADD COLUMN     "timeZone" TEXT;

-- CreateTable
CREATE TABLE "TwoFactor" (
    "accountId" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "secret" TEXT,
    "lastStep" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TwoFactor_pkey" PRIMARY KEY ("accountId")
);

-- CreateTable
CREATE TABLE "BackupCode" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3),

    CONSTRAINT "BackupCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthTicket" (
    "tokenHash" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuthTicket_pkey" PRIMARY KEY ("tokenHash")
);

-- CreateTable
CREATE TABLE "ProblemReport" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProblemReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BackupCode_accountId_idx" ON "BackupCode"("accountId");

-- CreateIndex
CREATE INDEX "AuthTicket_accountId_idx" ON "AuthTicket"("accountId");

-- CreateIndex
CREATE INDEX "AuthTicket_expiresAt_idx" ON "AuthTicket"("expiresAt");

-- CreateIndex
CREATE INDEX "ProblemReport_accountId_idx" ON "ProblemReport"("accountId");

-- CreateIndex
CREATE INDEX "Account_state_deleteAt_idx" ON "Account"("state", "deleteAt");

-- AddForeignKey
ALTER TABLE "TwoFactor" ADD CONSTRAINT "TwoFactor_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BackupCode" ADD CONSTRAINT "BackupCode_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuthTicket" ADD CONSTRAINT "AuthTicket_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemReport" ADD CONSTRAINT "ProblemReport_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
