import type { OrderDetail, OrderList, OrderSlip, SettingsDto } from '@tunivibe/schemas';
import { EmailService } from '../src/email/email.service.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import type { EmailRecorder } from './helpers/email-recorder.js';
import { makeOrder, orderableHoodie } from './helpers/orders.js';

const url = '/api/admin/orders';

describe("The team's orders (e2e)", () => {
  let t: TestApp;
  let mail: EmailRecorder;

  beforeEach(async () => {
    t = await createTestApp();
    mail = t.app.get(EmailService) as unknown as EmailRecorder;
  });

  afterEach(async () => {
    await t.app.close();
  });

  const list = async (query = '') => (await t.agent.get(`${url}${query}`).expect(200)).body as OrderList;
  const detail = async (number: number) => (await t.agent.get(`${url}/TV-${number}`).expect(200)).body as OrderDetail;
  const move = (number: number, action: string, from: string) => t.agent.post(`${url}/TV-${number}/${action}`).send({ from });
  const stock = async (variantId: string) => (await t.prisma.variant.findUniqueOrThrow({ where: { id: variantId } })).stock;
  const days = (count: number) => new Date(Date.now() - count * 86_400_000);
  /** Réglages with two priced areas and two companies; the first company answers. */
  const withCompanies = async () => {
    const current = (await t.agent.get('/api/admin/settings').expect(200)).body as SettingsDto;
    const saved = (
      await t.agent
        .put('/api/admin/settings')
        .send({
          ...current,
          contactEmail: 'contact@tuni-vibe.com',
          contactPhone: '71234567',
          areas: [
            { name: 'Grand Tunis', governorates: ['tunis', 'ariana'], daysFrom: 1, daysTo: 2, priceMillimes: 8_000 },
            { name: 'Sud', governorates: ['gabes'], daysFrom: 3, daysTo: 5, priceMillimes: 10_000 },
          ],
          companies: [
            { name: 'Intigo', trackingUrl: 'https://exemple.tn/suivi/{numero}', hidden: false },
            { name: 'Rapid-Poste', trackingUrl: null, hidden: false },
          ],
        })
        .expect(200)
    ).body as SettingsDto;
    return saved.companies[0]!.id!;
  };

  it('lists the orders to confirm first, with counts, search and period', async () => {
    const hoodie = await orderableHoodie(t.prisma);
    await makeOrder(t.prisma, hoodie, { createdAt: days(10), firstName: 'Old', phone: '55111222' });
    await makeOrder(t.prisma, hoodie, { quantity: 2, firstName: 'Sami', lastName: 'Trabelsi', phone: '98765432', city: 'Sfax' });
    await makeOrder(t.prisma, hoodie, { status: 'delivered' });
    await makeOrder(t.prisma, hoodie, { status: 'cancelled' });

    const opened = await list();
    expect(opened.items.map((item) => item.number)).toEqual(['TV-1002', 'TV-1001']);
    expect(opened.counts).toEqual({ all: 4, toConfirm: 2, beingPrepared: 0, onItsWay: 0, delivered: 1, returned: 0, cancelled: 1 });
    expect(opened.items[0]).toEqual({
      number: 'TV-1002',
      placedAt: expect.any(String),
      customer: 'Sami Trabelsi',
      phone: '98765432',
      city: 'Sfax',
      pieces: 2,
      payment: 'cashOnDelivery',
      status: 'toConfirm',
      totalMillimes: 186_000,
      noAnswers: 0,
      refused: 0,
    });
    expect((await list('?status=all')).items).toHaveLength(4);
    expect((await list('?status=all&q=TV-1003')).items.map((item) => item.number)).toEqual(['TV-1003']);
    expect((await list('?status=all&q=1003')).items.map((item) => item.number)).toEqual(['TV-1003']);
    expect((await list('?status=all&q=98 765 432')).items.map((item) => item.number)).toEqual(['TV-1002']);
    expect((await list('?status=all&q=TRABEL')).items.map((item) => item.number)).toEqual(['TV-1002']);
    const week = await list('?status=all&period=7d');
    expect(week.items).toHaveLength(3);
    expect(week.counts.toConfirm).toBe(1);
    expect((await list('?period=today')).items.map((item) => item.number)).toEqual(['TV-1002']);
  });

  it('pages the list, 50 at a time', async () => {
    const hoodie = await orderableHoodie(t.prisma);
    for (let index = 0; index < 51; index += 1) await makeOrder(t.prisma, hoodie);
    const first = await list();
    expect(first).toMatchObject({ total: 51, page: 1, pages: 2 });
    expect(first.items).toHaveLength(50);
    expect((await list('?page=2')).items.map((item) => item.number)).toEqual(['TV-1001']);
  });

  it("shows an order with its customer's earlier orders and refused parcels", async () => {
    const hoodie = await orderableHoodie(t.prisma);
    await makeOrder(t.prisma, hoodie, { status: 'returned', createdAt: days(30) });
    await makeOrder(t.prisma, hoodie, { status: 'delivered', createdAt: days(20) });
    const { number } = await makeOrder(t.prisma, hoodie, { phone: '22345678' });
    await makeOrder(t.prisma, hoodie, { phone: '99999999' });

    const shown = await detail(number);
    expect(shown).toMatchObject({
      number: 'TV-1003',
      status: 'toConfirm',
      locale: 'fr',
      customer: { firstName: 'Ali', lastName: 'Ben Salah', email: 'ali@exemple.tn', phone: '22345678' },
      address: { address: '12 rue de Marseille', city: 'Tunis', governorate: 'tunis', postalCode: '1000' },
      lines: [{ name: 'Nuit', line: 'Ma phrase', colourNameFr: 'Noir', size: 'm', quantity: 1, priceMillimes: 89_000, photo: expect.objectContaining({ width: 1200 }) }],
      payment: 'cashOnDelivery',
      totalMillimes: 97_000,
      delivery: { area: 'Toute la Tunisie', daysFrom: 2, daysTo: 4 },
      deliveryCompany: null,
      trackingNumber: null,
      note: '',
      earlierOrders: 2,
      refused: 1,
      noAnswers: 0,
      failedEmails: [],
      actions: ['confirm', 'no-answer', 'cancel', 'correct'],
    });
    expect(shown.events).toEqual([{ type: 'placed', at: expect.any(String), by: null, detail: {} }]);
    await t.agent.get(`${url}/TV-9999`).expect(404);
    await t.agent.get(`${url}/nope`).expect(404);
  });

  it('moves an order through every status, e-mails included', async () => {
    const companyId = await withCompanies();
    const hoodie = await orderableHoodie(t.prisma);
    const { number } = await makeOrder(t.prisma, hoodie);

    expect((await move(number, 'confirm', 'toConfirm').expect(200)).body.status).toBe('beingPrepared');
    const shipped = (await t.agent.post(`${url}/TV-${number}/ship`).send({ from: 'beingPrepared', companyId, trackingNumber: 'AB12' }).expect(200)).body as OrderDetail;
    expect(shipped).toMatchObject({ status: 'onItsWay', deliveryCompany: { id: companyId, name: 'Intigo' }, trackingNumber: 'AB12', actions: ['deliver', 'return', 'correct-tracking'] });
    const corrected = (await t.agent.post(`${url}/TV-${number}/ship`).send({ from: 'onItsWay', companyId, trackingNumber: 'AB13' }).expect(200)).body as OrderDetail;
    expect(corrected).toMatchObject({ status: 'onItsWay', trackingNumber: 'AB13' });
    const delivered = (await move(number, 'deliver', 'onItsWay').expect(200)).body as OrderDetail;
    expect(delivered).toMatchObject({ status: 'delivered', actions: [] });

    expect(mail.sent.map((sent) => sent.subject)).toEqual(['Ta commande TV-1001 est confirmée', 'Ta commande TV-1001 est en route']);
    expect(mail.sent[1]!.text).toContain('https://exemple.tn/suivi/AB12');
    expect(delivered.events.map((event) => [event.type, event.by])).toEqual(
      expect.arrayContaining([
        ['confirmed', 'Sadek'],
        ['shipped', 'Sadek'],
        ['trackingCorrected', 'Sadek'],
        ['delivered', 'Sadek'],
      ]),
    );
  });

  it('notes unanswered calls', async () => {
    const { number } = await makeOrder(t.prisma, await orderableHoodie(t.prisma));
    await move(number, 'no-answer', 'toConfirm').expect(200);
    const shown = (await move(number, 'no-answer', 'toConfirm').expect(200)).body as OrderDetail;
    expect(shown).toMatchObject({ status: 'toConfirm', noAnswers: 2 });
    expect((await list()).items[0]!.noAnswers).toBe(2);
    expect(mail.sent).toHaveLength(0);
  });

  it('puts the pieces back when cancelling or on a return', async () => {
    const companyId = await withCompanies();
    const hoodie = await orderableHoodie(t.prisma, 'Nuit', 3);
    const cancelled = await makeOrder(t.prisma, hoodie, { quantity: 2 });
    await move(cancelled.number, 'cancel', 'toConfirm').expect(200);
    expect(await stock(hoodie.variantId)).toBe(5);
    expect(mail.sent.map((sent) => sent.subject)).toEqual(['Ta commande TV-1001 est annulée']);

    const returned = await makeOrder(t.prisma, hoodie, { quantity: 1, status: 'onItsWay', deliveryCompanyId: companyId, trackingNumber: 'X' });
    await move(returned.number, 'return', 'onItsWay').expect(200);
    expect(await stock(hoodie.variantId)).toBe(6);
    const prepared = await makeOrder(t.prisma, hoodie, { status: 'beingPrepared' });
    await move(prepared.number, 'cancel', 'beingPrepared').expect(200);
    expect(await stock(hoodie.variantId)).toBe(7);
  });

  it('refuses a move from a status the order has left, and one of two at once', async () => {
    const { number } = await makeOrder(t.prisma, await orderableHoodie(t.prisma));
    expect((await move(number, 'confirm', 'beingPrepared').expect(409)).body).toMatchObject({ reason: 'changed' });
    expect((await move(number, 'deliver', 'toConfirm').expect(409)).body).toMatchObject({ reason: 'changed' });
    const both = await Promise.all([move(number, 'confirm', 'toConfirm'), move(number, 'confirm', 'toConfirm')]);
    expect(both.map((res) => res.status).sort((a, b) => a - b)).toEqual([200, 409]);
    expect(mail.sent.filter((sent) => sent.subject.includes('confirmée'))).toHaveLength(1);
  });

  it('corrects the details, never the price', async () => {
    await withCompanies();
    const { number } = await makeOrder(t.prisma, await orderableHoodie(t.prisma));
    const body = {
      from: 'toConfirm',
      email: 'sami@exemple.tn',
      phone: '98 765 432',
      firstName: 'Sami',
      lastName: 'Trabelsi',
      address: '3 avenue Habib Bourguiba',
      city: 'Ariana',
      governorate: 'ariana',
      postalCode: '',
    };
    const corrected = (await t.agent.put(`${url}/TV-${number}/details`).send(body).expect(200)).body as OrderDetail;
    expect(corrected).toMatchObject({
      customer: { firstName: 'Sami', lastName: 'Trabelsi', email: 'sami@exemple.tn', phone: '98765432' },
      address: { address: '3 avenue Habib Bourguiba', city: 'Ariana', governorate: 'ariana', postalCode: null },
      totalMillimes: 97_000,
    });
    expect(corrected.events.find((event) => event.type === 'detailsCorrected')).toMatchObject({
      by: 'Sadek',
      detail: { before: expect.objectContaining({ phone: '22345678', governorate: 'tunis' }), after: expect.objectContaining({ phone: '98765432', governorate: 'ariana' }) },
    });
    expect((await t.agent.put(`${url}/TV-${number}/details`).send({ ...body, governorate: 'gabes' }).expect(409)).body).toMatchObject({ reason: 'deliveryPrice' });
    expect((await t.agent.put(`${url}/TV-${number}/details`).send({ ...body, governorate: 'sfax' }).expect(409)).body).toMatchObject({ reason: 'deliveryPrice' });
    await t.agent.put(`${url}/TV-${number}/details`).send({ ...body, phone: '12' }).expect(400);
    await move(number, 'cancel', 'toConfirm').expect(200);
    await t.agent.put(`${url}/TV-${number}/details`).send({ ...body, from: 'cancelled' }).expect(409);
  });

  it('keeps the copy of a hoodie changed or a size removed after ordering', async () => {
    const companyId = await withCompanies();
    const hoodie = await orderableHoodie(t.prisma);
    const { number } = await makeOrder(t.prisma, hoodie, { status: 'onItsWay', deliveryCompanyId: companyId, trackingNumber: 'X' });
    await t.prisma.product.update({ where: { id: hoodie.productId }, data: { name: 'Nouveau nom', priceMillimes: 120_000 } });
    await t.prisma.variant.delete({ where: { id: hoodie.variantId } });

    const shown = await detail(number);
    expect(shown.lines).toEqual([expect.objectContaining({ name: 'Nuit', priceMillimes: 89_000, photo: null })]);
    const [slip] = (await t.agent.get(`${url}/slips?numbers=TV-${number}`).expect(200)).body as OrderSlip[];
    expect(slip!.lines).toEqual([{ name: 'Nuit', line: 'Ma phrase', colourNameFr: 'Noir', colourNameEn: 'Black', size: 'm', quantity: 1, priceMillimes: 89_000 }]);
    await move(number, 'return', 'onItsWay').expect(200);
  });

  it('sends again only an e-mail that still fits the order', async () => {
    const { id, number } = await makeOrder(t.prisma, await orderableHoodie(t.prisma));
    await t.agent.post(`${url}/TV-${number}/emails/shipped`).expect(409);
    await t.prisma.orderEvent.create({ data: { orderId: id, type: 'emailFailed', detail: { email: 'received' } } });
    await move(number, 'cancel', 'toConfirm').expect(200);
    // The received e-mail ("on t'appelle pour confirmer") no longer fits a cancelled order
    expect((await t.agent.post(`${url}/TV-${number}/emails/received`).expect(409)).body.reason).toBe('changed');
    await t.agent.post(`${url}/TV-${number}/emails/cancelled`).expect(200);
    expect(mail.sent).toHaveLength(2);
  });

  it('sends an e-mail again, and forgets a failure once it went out', async () => {
    const { id, number } = await makeOrder(t.prisma, await orderableHoodie(t.prisma));
    await t.prisma.orderEvent.create({ data: { orderId: id, type: 'emailFailed', detail: { email: 'received' } } });
    expect((await detail(number)).failedEmails).toEqual(['received']);
    expect((await t.agent.post(`${url}/TV-${number}/emails/received`).expect(200)).body).toEqual({ sent: true });
    expect(mail.sent.map((sent) => [sent.to, sent.subject])).toEqual([['ali@exemple.tn', 'Ta commande TV-1001 est reçue']]);
    const shown = await detail(number);
    expect(shown.failedEmails).toEqual([]);
    expect(shown.events.at(-1)).toMatchObject({ type: 'emailSent', by: 'Sadek', detail: { email: 'received' } });
    mail.failNext = true;
    expect((await t.agent.post(`${url}/TV-${number}/emails/received`).expect(200)).body).toEqual({ sent: false });
    await t.agent.post(`${url}/TV-${number}/emails/nope`).expect(400);
  });

  it('saves the note', async () => {
    const { number } = await makeOrder(t.prisma, await orderableHoodie(t.prisma));
    expect((await t.agent.put(`${url}/TV-${number}/note`).send({ note: ' Appeler après 18 h ' }).expect(200)).body.note).toBe('Appeler après 18 h');
    await t.agent.put(`${url}/TV-${number}/note`).send({ note: 'a'.repeat(1001) }).expect(400);
  });

  it('exports the orders the list shows', async () => {
    const hoodie = await orderableHoodie(t.prisma);
    await makeOrder(t.prisma, hoodie, { firstName: 'Ali "Bob"' });
    await makeOrder(t.prisma, hoodie, { status: 'delivered' });
    const res = await t.agent.get(`${url}/export?status=toConfirm`).expect(200);
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="commandes-\d{4}-\d{2}-\d{2}\.csv"$/);
    const rows = res.text.split('\r\n').filter(Boolean);
    expect(rows[0]!.startsWith('﻿Commande;')).toBe(true);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toContain('"Ali ""Bob"" Ben Salah"');
    expect(res.text.split('\r\n').filter(Boolean)).toHaveLength(2);
    expect((await t.agent.get(`${url}/export?status=all`).expect(200)).text.split('\r\n').filter(Boolean)).toHaveLength(3);
  });

  it('gives the slips of several orders, never a cancelled one', async () => {
    await withCompanies();
    const hoodie = await orderableHoodie(t.prisma);
    await makeOrder(t.prisma, hoodie, { quantity: 2 });
    await makeOrder(t.prisma, hoodie, { status: 'cancelled' });
    await makeOrder(t.prisma, hoodie, { address: 'نهج <b>ابن خلدون</b>' });
    const slips = (await t.agent.get(`${url}/slips?numbers=TV-1001,TV-1002,TV-1003`).expect(200)).body as OrderSlip[];
    expect(slips.map((slip) => slip.number)).toEqual(['TV-1001', 'TV-1003']);
    expect(slips[0]).toMatchObject({
      shop: { email: 'contact@tuni-vibe.com', phone: '71234567' },
      recipient: { firstName: 'Ali', lastName: 'Ben Salah', phone: '22345678', address: '12 rue de Marseille', city: 'Tunis', governorate: 'tunis', postalCode: '1000' },
      toCollectMillimes: 186_000,
      deliveryCompany: null,
      trackingNumber: null,
    });
    expect(slips[1]!.recipient.address).toBe('نهج <b>ابن خلدون</b>');
    const many = Array.from({ length: 51 }, (_, index) => `TV-${1001 + index}`).join(',');
    await t.agent.get(`${url}/slips?numbers=${many}`).expect(400);
  });

  it('keeps orders to the team', async () => {
    await t.anonymous.get(url).expect(401);
    await t.anonymous.get(`${url}/TV-1001`).expect(401);
    await t.anonymous.post(`${url}/TV-1001/confirm`).send({ from: 'toConfirm' }).expect(401);
    await t.anonymous.get(`${url}/export`).expect(401);
  });
});
