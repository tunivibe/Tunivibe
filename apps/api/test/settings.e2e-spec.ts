import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SettingsDto, StoreDelivery } from '@tunivibe/schemas';
import { createTestApp, type TestApp } from './helpers/app.js';
import { makeProduct } from './helpers/products.js';

const ALL = ['tunis', 'ariana', 'ben-arous', 'manouba', 'nabeul', 'zaghouan', 'bizerte', 'beja', 'jendouba', 'kef', 'siliana', 'sousse', 'monastir', 'mahdia', 'sfax', 'kairouan', 'kasserine', 'sidi-bouzid', 'gabes', 'medenine', 'tataouine', 'gafsa', 'tozeur', 'kebili'];

describe('Réglages (e2e)', () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.app.close();
  });

  const settings = async (): Promise<SettingsDto> => (await t.agent.get('/api/admin/settings').expect(200)).body;
  const delivery = async (): Promise<StoreDelivery> => (await t.anonymous.get('/api/store/delivery').expect(200)).body;
  const filled = (current: SettingsDto): SettingsDto => ({
    contactEmail: 'contact@tuni-vibe.com',
    contactPhone: '22 345 678',
    instagram: '@tunivibe',
    freeDeliveryFromMillimes: 200_000,
    returnDays: 14,
    areas: [
      { id: current.areas[0]!.id, name: 'Grand Tunis', governorates: ['tunis', 'ariana', 'ben-arous', 'manouba'], daysFrom: 1, daysTo: 2, priceMillimes: 7_000 },
      { name: 'Autres gouvernorats', governorates: ['sfax', 'sousse'], daysFrom: 2, daysTo: 4, priceMillimes: 8_000 },
      { name: 'Bientôt', governorates: ['gabes'], daysFrom: 3, daysTo: 5, priceMillimes: null },
    ],
    companies: [{ name: 'Intigo', trackingUrl: 'https://exemple.tn/suivi/{numero}', hidden: false }, { name: 'Rapid-Poste', trackingUrl: null, hidden: false }],
  });

  it('starts with Toute la Tunisie, without a price, and delivers nowhere', async () => {
    const start = await settings();
    expect(start).toEqual({
      contactEmail: null,
      contactPhone: null,
      instagram: null,
      freeDeliveryFromMillimes: null,
      returnDays: null,
      areas: [{ id: expect.any(String), name: 'Toute la Tunisie', governorates: ALL, daysFrom: 2, daysTo: 4, priceMillimes: null }],
      companies: [],
    });
    expect(await delivery()).toEqual({ freeFromMillimes: null, governorates: {} });
    const res = await t.anonymous.get('/api/store/delivery');
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('saves the whole of Réglages at once', async () => {
    const saved = (await t.agent.put('/api/admin/settings').send(filled(await settings())).expect(200)).body as SettingsDto;
    expect(saved).toMatchObject({ contactEmail: 'contact@tuni-vibe.com', contactPhone: '22345678', instagram: 'tunivibe', returnDays: 14 });
    expect(saved.areas.map((area) => area.name)).toEqual(['Grand Tunis', 'Autres gouvernorats', 'Bientôt']);
    expect(saved.companies).toEqual([
      { id: expect.any(String), name: 'Intigo', trackingUrl: 'https://exemple.tn/suivi/{numero}', hidden: false },
      { id: expect.any(String), name: 'Rapid-Poste', trackingUrl: null, hidden: false },
    ]);
    expect(await settings()).toEqual(saved);
  });

  it('refuses a governorate in two areas, with the field', async () => {
    const current = await settings();
    const twice = { ...filled(current), areas: [filled(current).areas[0], { ...filled(current).areas[1]!, governorates: ['tunis'] }] };
    const res = await t.agent.put('/api/admin/settings').send(twice).expect(400);
    expect(res.body.issues).toEqual([{ path: 'areas.1.governorates', message: 'Tunis est déjà dans la zone « Grand Tunis ».' }]);
    expect(await settings()).toEqual(current);
  });

  it('delivers each governorate of a priced area, with the free amount', async () => {
    await t.agent.put('/api/admin/settings').send(filled(await settings())).expect(200);
    const answer = await delivery();
    expect(answer.freeFromMillimes).toBe(200_000);
    expect(answer.governorates.tunis).toEqual({ area: 'Grand Tunis', daysFrom: 1, daysTo: 2, priceMillimes: 7_000 });
    expect(answer.governorates.sfax).toEqual({ area: 'Autres gouvernorats', daysFrom: 2, daysTo: 4, priceMillimes: 8_000 });
    expect(answer.governorates.gabes).toBeUndefined();
    expect(Object.keys(answer.governorates)).toHaveLength(6);
  });

  it('hides a company an order used instead of deleting it, and deletes one never used', async () => {
    const saved = (await t.agent.put('/api/admin/settings').send(filled(await settings())).expect(200)).body as SettingsDto;
    const [intigo, rapid] = saved.companies;
    const productId = await makeProduct(t.prisma, { name: 'Nuit' });
    await t.prisma.order.create({
      data: {
        key: randomUUID(), locale: 'fr', email: 'ali@exemple.tn', phone: '22345678', firstName: 'Ali', lastName: 'B', address: 'Rue', city: 'Tunis', governorate: 'tunis',
        subtotalMillimes: 1, deliveryMillimes: 0, totalMillimes: 1, deliveryAreaName: 'Grand Tunis', deliveryDaysFrom: 1, deliveryDaysTo: 2, deliveryCompanyId: intigo!.id,
        lines: { create: [{ productId, slug: 'nuit', name: 'Nuit', colourKey: 'noir', colourNameFr: 'Noir', colourNameEn: 'Black', size: 'm', quantity: 1, priceMillimes: 1 }] },
      },
    });
    const without = (await t.agent.put('/api/admin/settings').send({ ...saved, companies: [] }).expect(200)).body as SettingsDto;
    expect(without.companies).toEqual([{ ...intigo, hidden: true }]);
    expect(await t.prisma.deliveryCompany.findUnique({ where: { id: rapid!.id } })).toBeNull();
  });

  it('keeps Réglages to the team', async () => {
    await t.anonymous.get('/api/admin/settings').expect(401);
    await t.anonymous.put('/api/admin/settings').send({}).expect(401);
  });
});
