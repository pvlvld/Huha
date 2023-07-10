/*
  Warnings:

  - You are about to drop the column `has_moder_perm` on the `Admin` table. All the data in the column will be lost.
  - You are about to drop the `_AdminToGroup` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "_AdminToGroup" DROP CONSTRAINT "_AdminToGroup_A_fkey";

-- DropForeignKey
ALTER TABLE "_AdminToGroup" DROP CONSTRAINT "_AdminToGroup_B_fkey";

-- AlterTable
ALTER TABLE "Admin" DROP COLUMN "has_moder_perm";

-- DropTable
DROP TABLE "_AdminToGroup";

-- CreateTable
CREATE TABLE "AdminToGroup" (
    "id" SERIAL NOT NULL,
    "adminId" BIGINT NOT NULL,
    "groupId" BIGINT NOT NULL,
    "has_moder_perm" BOOLEAN NOT NULL,

    CONSTRAINT "AdminToGroup_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "AdminToGroup" ADD CONSTRAINT "AdminToGroup_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminToGroup" ADD CONSTRAINT "AdminToGroup_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
