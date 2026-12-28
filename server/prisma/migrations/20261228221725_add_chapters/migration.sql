-- CreateEnum
CREATE TYPE "ProgressUnit" AS ENUM ('PAGES', 'CHAPTERS');

-- AlterTable
ALTER TABLE "UserBook" ADD COLUMN     "currentChapter" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "progressUnit" "ProgressUnit" NOT NULL DEFAULT 'PAGES',
ADD COLUMN     "totalChapters" INTEGER;
