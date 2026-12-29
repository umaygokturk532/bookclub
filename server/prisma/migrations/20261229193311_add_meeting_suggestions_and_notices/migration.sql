-- CreateEnum
CREATE TYPE "MeetingNoticeType" AS ENUM ('PLANNED', 'MOVED', 'CANCELLED', 'GOING', 'CANT', 'SUGGESTED');

-- CreateTable
CREATE TABLE "MeetingSuggestion" (
    "id" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "meetingId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,

    CONSTRAINT "MeetingSuggestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeetingSuggestionVote" (
    "id" TEXT NOT NULL,
    "answer" "MeetingAnswerType" NOT NULL,
    "suggestionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "MeetingSuggestionVote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeetingNotice" (
    "id" TEXT NOT NULL,
    "type" "MeetingNoticeType" NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seenAt" TIMESTAMP(3),
    "userId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,
    "meetingId" TEXT,

    CONSTRAINT "MeetingNotice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MeetingSuggestion_meetingId_startsAt_key" ON "MeetingSuggestion"("meetingId", "startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "MeetingSuggestionVote_suggestionId_userId_key" ON "MeetingSuggestionVote"("suggestionId", "userId");

-- CreateIndex
CREATE INDEX "MeetingNotice_userId_seenAt_idx" ON "MeetingNotice"("userId", "seenAt");

-- CreateIndex
CREATE INDEX "MeetingNotice_meetingId_idx" ON "MeetingNotice"("meetingId");

-- AddForeignKey
ALTER TABLE "MeetingSuggestion" ADD CONSTRAINT "MeetingSuggestion_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingSuggestion" ADD CONSTRAINT "MeetingSuggestion_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingSuggestionVote" ADD CONSTRAINT "MeetingSuggestionVote_suggestionId_fkey" FOREIGN KEY ("suggestionId") REFERENCES "MeetingSuggestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingSuggestionVote" ADD CONSTRAINT "MeetingSuggestionVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingNotice" ADD CONSTRAINT "MeetingNotice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingNotice" ADD CONSTRAINT "MeetingNotice_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingNotice" ADD CONSTRAINT "MeetingNotice_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingNotice" ADD CONSTRAINT "MeetingNotice_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingNotice" ADD CONSTRAINT "MeetingNotice_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE SET NULL ON UPDATE CASCADE;
