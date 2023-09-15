/*
  Warnings:

  - The primary key for the `AdminToGroup` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `id` on the `AdminToGroup` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "AdminToGroup_id_key";

-- AlterTable
ALTER TABLE "AdminToGroup" DROP CONSTRAINT "AdminToGroup_pkey",
ADD CONSTRAINT "AdminToGroup_pkey" PRIMARY KEY ("adminId", "groupId");

ALTER TABLE "AdminToGroup" DROP COLUMN "id"