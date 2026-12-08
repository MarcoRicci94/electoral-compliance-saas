/*
  Warnings:

  - Added the required column `organization_id` to the `donors` table without a default value. This is not possible if the table is not empty.
  - Added the required column `organization_id` to the `suppliers` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "donors" ADD COLUMN     "organization_id" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "suppliers" ADD COLUMN     "organization_id" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "donors_organization_id_last_name_idx" ON "donors"("organization_id", "last_name");

-- CreateIndex
CREATE INDEX "donors_organization_id_company_name_idx" ON "donors"("organization_id", "company_name");

-- CreateIndex
CREATE INDEX "suppliers_organization_id_name_idx" ON "suppliers"("organization_id", "name");

-- AddForeignKey
ALTER TABLE "donors" ADD CONSTRAINT "donors_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
