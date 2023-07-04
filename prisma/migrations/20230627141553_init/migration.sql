-- CreateTable
CREATE TABLE "Group" (
    "id" BIGINT NOT NULL,
    "name" TEXT NOT NULL,
    "username" TEXT,
    "settings" TEXT NOT NULL,

    CONSTRAINT "Group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Admin" (
    "id" BIGINT NOT NULL,
    "name" TEXT NOT NULL,
    "username" TEXT,
    "status" TEXT NOT NULL,
    "has_moder_perm" BOOLEAN NOT NULL,

    CONSTRAINT "Admin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_AdminToGroup" (
    "A" BIGINT NOT NULL,
    "B" BIGINT NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Group_id_key" ON "Group"("id");

-- CreateIndex
CREATE UNIQUE INDEX "Group_username_key" ON "Group"("username");

-- CreateIndex
CREATE UNIQUE INDEX "Admin_id_key" ON "Admin"("id");

-- CreateIndex
CREATE UNIQUE INDEX "Admin_username_key" ON "Admin"("username");

-- CreateIndex
CREATE UNIQUE INDEX "_AdminToGroup_AB_unique" ON "_AdminToGroup"("A", "B");

-- CreateIndex
CREATE INDEX "_AdminToGroup_B_index" ON "_AdminToGroup"("B");

-- AddForeignKey
ALTER TABLE "_AdminToGroup" ADD CONSTRAINT "_AdminToGroup_A_fkey" FOREIGN KEY ("A") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_AdminToGroup" ADD CONSTRAINT "_AdminToGroup_B_fkey" FOREIGN KEY ("B") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;
