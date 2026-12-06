-- CreateEnum
CREATE TYPE "Audience" AS ENUM ('men', 'women', 'unisex');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('draft', 'live');

-- CreateEnum
CREATE TYPE "Size" AS ENUM ('xs', 's', 'm', 'l', 'xl', 'xxl');

-- CreateTable
CREATE TABLE "Product" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT,
    "priceMillimes" INTEGER,
    "audience" "Audience" NOT NULL DEFAULT 'unisex',
    "status" "ProductStatus" NOT NULL DEFAULT 'draft',
    "line" TEXT,
    "lineSource" TEXT NOT NULL DEFAULT '',
    "summary" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "fit" TEXT NOT NULL DEFAULT '',
    "care" TEXT NOT NULL DEFAULT '',
    "sizes" "Size"[],
    "searchText" TEXT NOT NULL DEFAULT '',
    "version" INTEGER NOT NULL DEFAULT 1,
    "recentSaveIds" TEXT[],
    "firstLiveAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Colour" (
    "id" UUID NOT NULL,
    "nameFr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "hex" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Colour_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductColour" (
    "id" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "colourId" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "ProductColour_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Variant" (
    "id" UUID NOT NULL,
    "productColourId" UUID NOT NULL,
    "size" "Size" NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Variant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Photo" (
    "id" UUID NOT NULL,
    "productColourId" UUID,
    "position" INTEGER NOT NULL DEFAULT 0,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Photo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");

-- CreateIndex
CREATE INDEX "Product_createdAt_idx" ON "Product"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Colour_nameKey_key" ON "Colour"("nameKey");

-- CreateIndex
CREATE INDEX "ProductColour_colourId_idx" ON "ProductColour"("colourId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductColour_productId_colourId_key" ON "ProductColour"("productId", "colourId");

-- CreateIndex
CREATE UNIQUE INDEX "Variant_productColourId_size_key" ON "Variant"("productColourId", "size");

-- CreateIndex
CREATE INDEX "Photo_productColourId_idx" ON "Photo"("productColourId");

-- AddForeignKey
ALTER TABLE "ProductColour" ADD CONSTRAINT "ProductColour_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductColour" ADD CONSTRAINT "ProductColour_colourId_fkey" FOREIGN KEY ("colourId") REFERENCES "Colour"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Variant" ADD CONSTRAINT "Variant_productColourId_fkey" FOREIGN KEY ("productColourId") REFERENCES "ProductColour"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Photo" ADD CONSTRAINT "Photo_productColourId_fkey" FOREIGN KEY ("productColourId") REFERENCES "ProductColour"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- A stock can never go below 0, whatever the code does
ALTER TABLE "Variant" ADD CONSTRAINT "Variant_stock_check" CHECK ("stock" >= 0);
