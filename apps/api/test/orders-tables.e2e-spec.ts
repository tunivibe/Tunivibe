import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { GOVERNORATES } from '@tunivibe/schemas';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDatabase } from './helpers/db.js';

describe('The order tables (e2e)', () => {
  let t: TestApp;

  beforeEach(async () => {
    t ??= await createTestApp();
    await resetDatabase(t.prisma);
  });

  afterAll(async () => {
    await t?.app.close();
  });

  const order = () =>
    t.prisma.order.create({
      data: {
        key: randomUUID(),
        locale: 'fr',
        email: 'ali@exemple.tn',
        phone: '22345678',
        firstName: 'Ali',
        lastName: 'Ben Salah',
        address: '12 rue de Marseille',
        city: 'Tunis',
        governorate: 'tunis',
        subtotalMillimes: 89_500,
        deliveryMillimes: 8_000,
        totalMillimes: 97_500,
        deliveryAreaName: 'Toute la Tunisie',
        deliveryDaysFrom: 2,
        deliveryDaysTo: 4,
      },
    });

  it('numbers orders from 1001 and starts with one area without a price', async () => {
    expect((await order()).number).toBe(1001);
    const second = await order();
    expect(second).toMatchObject({ number: 1002, status: 'toConfirm', payment: 'cashOnDelivery', note: '', postalCode: null });

    const areas = await t.prisma.deliveryArea.findMany();
    expect(areas).toEqual([
      expect.objectContaining({ name: 'Toute la Tunisie', daysFrom: 2, daysTo: 4, priceMillimes: null, position: 0, governorates: GOVERNORATES.map((one) => one.key) }),
    ]);
    expect(await t.prisma.storeSettings.findUnique({ where: { id: 1 } })).toMatchObject({
      contactEmail: null,
      contactPhone: null,
      instagram: null,
      freeDeliveryFromMillimes: null,
      returnDays: null,
    });
    expect(await t.prisma.deliveryCompany.count()).toBe(0);
  });
});
