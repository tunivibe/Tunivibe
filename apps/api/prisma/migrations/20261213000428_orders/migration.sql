-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('toConfirm', 'beingPrepared', 'onItsWay', 'delivered', 'returned', 'cancelled');

-- CreateEnum
CREATE TYPE "Payment" AS ENUM ('cashOnDelivery');

-- CreateEnum
CREATE TYPE "OrderEventType" AS ENUM ('placed', 'confirmed', 'noAnswer', 'detailsCorrected', 'cancelled', 'shipped', 'trackingCorrected', 'delivered', 'returned', 'emailFailed', 'emailSent');

-- CreateTable
CREATE TABLE "Order" (
    "id" UUID NOT NULL,
    "number" SERIAL NOT NULL,
    "key" UUID NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'toConfirm',
    "locale" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "governorate" TEXT NOT NULL,
    "postalCode" TEXT,
    "payment" "Payment" NOT NULL DEFAULT 'cashOnDelivery',
    "subtotalMillimes" INTEGER NOT NULL,
    "deliveryMillimes" INTEGER NOT NULL,
    "totalMillimes" INTEGER NOT NULL,
    "deliveryAreaName" TEXT NOT NULL,
    "deliveryDaysFrom" INTEGER NOT NULL,
    "deliveryDaysTo" INTEGER NOT NULL,
    "deliveryCompanyId" UUID,
    "trackingNumber" TEXT,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderLine" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "variantId" UUID,
    "productId" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "line" TEXT,
    "colourKey" TEXT NOT NULL,
    "colourNameFr" TEXT NOT NULL,
    "colourNameEn" TEXT NOT NULL,
    "size" "Size" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "priceMillimes" INTEGER NOT NULL,

    CONSTRAINT "OrderLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderEvent" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "type" "OrderEventType" NOT NULL,
    "teamMemberId" UUID,
    "detail" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryArea" (
    "id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "governorates" TEXT[],
    "daysFrom" INTEGER NOT NULL,
    "daysTo" INTEGER NOT NULL,
    "priceMillimes" INTEGER,

    CONSTRAINT "DeliveryArea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryCompany" (
    "id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "trackingUrl" TEXT,
    "hiddenAt" TIMESTAMP(3),

    CONSTRAINT "DeliveryCompany_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "instagram" TEXT,
    "freeDeliveryFromMillimes" INTEGER,
    "returnDays" INTEGER,

    CONSTRAINT "StoreSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Order_number_key" ON "Order"("number");

-- CreateIndex
CREATE UNIQUE INDEX "Order_key_key" ON "Order"("key");

-- CreateIndex
CREATE INDEX "Order_status_createdAt_idx" ON "Order"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Order_phone_idx" ON "Order"("phone");

-- CreateIndex
CREATE INDEX "OrderLine_variantId_idx" ON "OrderLine"("variantId");

-- CreateIndex
CREATE INDEX "OrderLine_productId_idx" ON "OrderLine"("productId");

-- CreateIndex
CREATE INDEX "OrderEvent_orderId_createdAt_idx" ON "OrderEvent"("orderId", "createdAt");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_deliveryCompanyId_fkey" FOREIGN KEY ("deliveryCompanyId") REFERENCES "DeliveryCompany"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "Variant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_teamMemberId_fkey" FOREIGN KEY ("teamMemberId") REFERENCES "TeamMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Order numbers start at 1001, shown as TV-1001 (features/orders.md)
ALTER SEQUENCE "Order_number_seq" RESTART WITH 1001;

-- Réglages start empty, with one area covering every governorate and no price yet
INSERT INTO "StoreSettings" ("id") VALUES (1);
INSERT INTO "DeliveryArea" ("id", "position", "name", "governorates", "daysFrom", "daysTo", "priceMillimes")
VALUES (
  gen_random_uuid(), 0, 'Toute la Tunisie',
  ARRAY['tunis', 'ariana', 'ben-arous', 'manouba', 'nabeul', 'zaghouan', 'bizerte', 'beja', 'jendouba', 'kef', 'siliana', 'sousse', 'monastir', 'mahdia', 'sfax', 'kairouan', 'kasserine', 'sidi-bouzid', 'gabes', 'medenine', 'tataouine', 'gafsa', 'tozeur', 'kebili'],
  2, 4, NULL
);
