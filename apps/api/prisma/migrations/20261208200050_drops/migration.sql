-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "dropId" UUID,
ADD COLUMN     "dropPosition" INTEGER;

-- CreateTable
CREATE TABLE "Drop" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "introFr" TEXT NOT NULL DEFAULT '',
    "introEn" TEXT NOT NULL DEFAULT '',
    "releaseAt" TIMESTAMP(3),
    "releasedAt" TIMESTAMP(3),
    "announced" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "recentSaveIds" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Drop_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Drop_nameKey_key" ON "Drop"("nameKey");

-- CreateIndex
CREATE UNIQUE INDEX "Drop_releaseAt_key" ON "Drop"("releaseAt");

-- CreateIndex
CREATE INDEX "Product_dropId_idx" ON "Product"("dropId");

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_dropId_fkey" FOREIGN KEY ("dropId") REFERENCES "Drop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
