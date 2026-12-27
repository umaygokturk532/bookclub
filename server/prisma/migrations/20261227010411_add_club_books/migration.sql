-- CreateTable
CREATE TABLE "ClubBook" (
    "id" TEXT NOT NULL,
    "shelf" "Shelf" NOT NULL,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clubId" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,

    CONSTRAINT "ClubBook_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClubBook_bookId_idx" ON "ClubBook"("bookId");

-- CreateIndex
CREATE UNIQUE INDEX "ClubBook_clubId_bookId_key" ON "ClubBook"("clubId", "bookId");

-- AddForeignKey
ALTER TABLE "ClubBook" ADD CONSTRAINT "ClubBook_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubBook" ADD CONSTRAINT "ClubBook_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;
