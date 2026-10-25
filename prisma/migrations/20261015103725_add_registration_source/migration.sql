-- CreateEnum
CREATE TYPE "RegistrationSource" AS ENUM ('ONLINE', 'OFFLINE');

-- AlterTable
ALTER TABLE "EventRegistration" ADD COLUMN     "source" "RegistrationSource" NOT NULL DEFAULT 'ONLINE';

-- CreateIndex
CREATE INDEX "EventRegistration_source_idx" ON "EventRegistration"("source");
