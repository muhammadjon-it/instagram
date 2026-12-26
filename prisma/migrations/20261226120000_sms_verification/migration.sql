-- AlterTable: ҳисобҳои мавҷуда ҳама почтаи тасдиқшуда доранд
ALTER TABLE "Account" ADD COLUMN "phone" TEXT,
ADD COLUMN "emailVerified" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "SmsSend" (
    "id" TEXT NOT NULL,
    "phoneKey" TEXT NOT NULL,
    "addressKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SmsSend_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SmsSend_createdAt_idx" ON "SmsSend"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Account_phone_key" ON "Account"("phone");
