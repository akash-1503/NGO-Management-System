-- AlterTable
ALTER TABLE "VolunteerEvent" ADD COLUMN     "taskCompleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "taskCompletedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Attachment_messageId_idx" ON "Attachment"("messageId");

-- CreateIndex
CREATE INDEX "Conversation_updatedAt_idx" ON "Conversation"("updatedAt");

-- CreateIndex
CREATE INDEX "ConversationMember_userId_idx" ON "ConversationMember"("userId");

-- CreateIndex
CREATE INDEX "ConversationMember_conversationId_idx" ON "ConversationMember"("conversationId");

-- CreateIndex
CREATE INDEX "VolunteerEvent_volunteerId_taskCompleted_idx" ON "VolunteerEvent"("volunteerId", "taskCompleted");
