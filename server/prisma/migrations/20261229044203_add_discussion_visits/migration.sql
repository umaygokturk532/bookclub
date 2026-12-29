-- CreateTable
CREATE TABLE "DiscussionVisit" (
    "id" TEXT NOT NULL,
    "lastSeenAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,

    CONSTRAINT "DiscussionVisit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DiscussionVisit_userId_clubId_bookId_key" ON "DiscussionVisit"("userId", "clubId", "bookId");

-- AddForeignKey
ALTER TABLE "DiscussionVisit" ADD CONSTRAINT "DiscussionVisit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscussionVisit" ADD CONSTRAINT "DiscussionVisit_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscussionVisit" ADD CONSTRAINT "DiscussionVisit_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;
