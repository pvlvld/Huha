-- CreateTable
CREATE TABLE "Stats" (
    "day" TIMESTAMP(3) NOT NULL,
    "total_updates" INTEGER NOT NULL,
    "deleted_messages" INTEGER NOT NULL,
    "groups" INTEGER NOT NULL,
    "users" INTEGER NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Stats_day_key" ON "Stats"("day");
