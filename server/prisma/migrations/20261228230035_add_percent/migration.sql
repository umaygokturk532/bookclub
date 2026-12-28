-- AlterEnum
ALTER TYPE "ProgressUnit" ADD VALUE 'PERCENT';

-- AlterTable
ALTER TABLE "UserBook" ADD COLUMN     "currentPercent" INTEGER NOT NULL DEFAULT 0;
