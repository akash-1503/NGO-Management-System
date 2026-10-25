-- CreateTable
CREATE TABLE "ParticipantAttendance" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "status" "AttendanceStatus" NOT NULL,
    "markedById" TEXT,
    "checkIn" TIMESTAMP(3),
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ParticipantAttendance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ParticipantAttendance_eventId_status_idx" ON "ParticipantAttendance"("eventId", "status");

-- CreateIndex
CREATE INDEX "ParticipantAttendance_userId_idx" ON "ParticipantAttendance"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ParticipantAttendance_userId_eventId_key" ON "ParticipantAttendance"("userId", "eventId");

-- AddForeignKey
ALTER TABLE "ParticipantAttendance" ADD CONSTRAINT "ParticipantAttendance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParticipantAttendance" ADD CONSTRAINT "ParticipantAttendance_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
