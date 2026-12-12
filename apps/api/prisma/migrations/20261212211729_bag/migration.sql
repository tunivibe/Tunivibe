-- CreateTable
CREATE TABLE "Bag" (
    "id" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BagLine" (
    "id" UUID NOT NULL,
    "bagId" UUID NOT NULL,
    "variantId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "heldUntil" TIMESTAMP(3),
    "firstHeldAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BagLine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Bag_tokenHash_key" ON "Bag"("tokenHash");

-- CreateIndex
CREATE INDEX "Bag_updatedAt_idx" ON "Bag"("updatedAt");

-- CreateIndex
CREATE INDEX "BagLine_variantId_heldUntil_idx" ON "BagLine"("variantId", "heldUntil");

-- CreateIndex
CREATE UNIQUE INDEX "BagLine_bagId_variantId_key" ON "BagLine"("bagId", "variantId");

-- AddForeignKey
ALTER TABLE "BagLine" ADD CONSTRAINT "BagLine_bagId_fkey" FOREIGN KEY ("bagId") REFERENCES "Bag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BagLine" ADD CONSTRAINT "BagLine_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "Variant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
