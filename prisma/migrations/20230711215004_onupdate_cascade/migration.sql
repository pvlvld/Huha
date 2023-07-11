/*
  Warnings:

  - A unique constraint covering the columns `[id]` on the table `AdminToGroup` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "AdminToGroup" DROP CONSTRAINT "AdminToGroup_adminId_fkey";

-- DropForeignKey
ALTER TABLE "AdminToGroup" DROP CONSTRAINT "AdminToGroup_groupId_fkey";

-- CreateIndex
CREATE UNIQUE INDEX "AdminToGroup_id_key" ON "AdminToGroup"("id");

-- AddForeignKey
ALTER TABLE "AdminToGroup" ADD CONSTRAINT "AdminToGroup_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminToGroup" ADD CONSTRAINT "AdminToGroup_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;
