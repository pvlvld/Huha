/*
  Warnings:

  - You are about to drop the column `total_updates` on the `Stats` table. All the data in the column will be lost.
  - Added the required column `total_messages` to the `Stats` table without a default value. This is not possible if the table is not empty.
  - Added the required column `unique_users` to the `Stats` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Stats" DROP COLUMN "total_updates",
ADD COLUMN     "total_messages" INTEGER NOT NULL,
ADD COLUMN     "unique_users" INTEGER NOT NULL;
