-- AlterTable
ALTER TABLE "campaigns" ADD COLUMN     "registered_voters" INTEGER,
ADD COLUMN     "registered_voters_reference_date" DATE,
ADD COLUMN     "registered_voters_source" TEXT;
