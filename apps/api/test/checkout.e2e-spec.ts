import { randomBytes, randomUUID } from 'node:crypto';
import { GOVERNORATES, type StoreOrderPlaced, type StoreOrderRefusal } from '@tunivibe/schemas';
import { EmailService } from '../src/email/email.service.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import type { EmailRecorder } from './helpers/email-recorder.js';
import { OrderMailer } from '../src/orders/order-mailer.js';
import { makeProduct } from './helpers/products.js';

const ALL = GOVERNORATES.map((one) => one.key);

describe('Placing an order (e2e)', () => {
  let t: TestApp;
  let mail: EmailRecorder;

  beforeEach(async () => {
    t = await createTestApp();
    mail = t.app.get(EmailService) as unknown as EmailRecorder;
  });

  afterEach(async () => {
    await t.app.close();
  });

  const secret = () => randomBytes(32).toString('base64url');
  let count = 0;
  /** A hoodie on sale at 89,000 TND, `stock` pieces of M in black. */
  const hoodie = async (name: string, stock = 5) => {
    count += 1;
    const slug = `${name.toLowerCase().replace(/\W+/g, '-')}-${count}`;
    const id = await makeProduct(t.prisma, { name, status: 'live', slug, priceMillimes: 89_000, line: 'Ma phrase', colours: [{ name: 'Noir', stock: { m: stock }, photos: 1 }] });
    const variant = await t.prisma.variant.findFirstOrThrow({ where: { productColour: { productId: id } } });
    return { id, slug, variantId: variant.id };
  };
  const add = (bag: string, slug: string) => t.anonymous.post('/api/store/bag/lines').set('X-Bag', bag).send({ slug, colour: 'noir', size: 'm' });
  const endHolds = () => t.prisma.bagLine.updateMany({ data: { heldUntil: new Date(Date.now() - 60_000) } });
  const priced = (areas: { governorates: string[]; priceMillimes: number | null }[] = [{ governorates: ALL, priceMillimes: 8_000 }], freeFrom: number | null = null) =>
    t.agent
      .put('/api/admin/settings')
      .send({
        contactEmail: 'contact@tuni-vibe.com',
        contactPhone: null,
        instagram: null,
        freeDeliveryFromMillimes: freeFrom,
        returnDays: null,
        areas: areas.map((area, index) => ({ name: `Zone ${index + 1}`, daysFrom: 2, daysTo: 4, ...area })),
        companies: [],
      })
      .expect(200);
  const form = (totalMillimes: number, fields: Record<string, unknown> = {}) => ({
    key: randomUUID(),
    locale: 'fr',
    email: 'Ali@Exemple.tn',
    phone: '+216 22 345 678',
    firstName: 'Ali',
    lastName: 'Ben Salah',
    address: '12 rue de Marseille',
    city: 'Tunis',
    governorate: 'tunis',
    postalCode: '1000',
    totalMillimes,
    ...fields,
  });
  const place = (bag: string, body: object) => t.anonymous.post('/api/store/orders').set('X-Bag', bag).send(body);
  const stock = async (variantId: string) => (await t.prisma.variant.findUniqueOrThrow({ where: { id: variantId } })).stock;

  it('turns the bag into an order: stock down, bag empty, number from 1001', async () => {
    await priced();
    const { slug, variantId } = await hoodie('Nuit');
    const bag = secret();
    await add(bag, slug).expect(200);
    await add(bag, slug).expect(200);
    const res = await place(bag, form(186_000)).expect(201);
    const placed = res.body as StoreOrderPlaced;
    expect(res.headers['cache-control']).toBe('no-store');
    expect(placed).toEqual({
      number: 'TV-1001',
      firstName: 'Ali',
      email: 'ali@exemple.tn',
      lines: [
        { name: 'Nuit', line: 'Ma phrase', colourNameFr: 'Noir', colourNameEn: 'Noir', size: 'm', quantity: 2, priceMillimes: 89_000, photo: expect.objectContaining({ width: 1200 }) },
      ],
      subtotalMillimes: 178_000,
      deliveryMillimes: 8_000,
      totalMillimes: 186_000,
      delivery: { area: 'Zone 1', daysFrom: 2, daysTo: 4 },
      address: { firstName: 'Ali', lastName: 'Ben Salah', address: '12 rue de Marseille', city: 'Tunis', governorate: 'tunis', postalCode: '1000' },
      contactEmail: 'contact@tuni-vibe.com',
    });
    expect(await stock(variantId)).toBe(3);
    expect(await t.prisma.bagLine.count()).toBe(0);
    expect(await t.prisma.bag.count()).toBe(1);
    const order = await t.prisma.order.findUniqueOrThrow({ where: { number: 1001 }, include: { events: true, lines: true } });
    expect(order).toMatchObject({ status: 'toConfirm', phone: '22345678', locale: 'fr', payment: 'cashOnDelivery' });
    expect(order.lines[0]).toMatchObject({ variantId, slug, colourKey: 'noir', quantity: 2 });
    expect(order.events.map((event) => event.type)).toContain('placed');
  });

  it('answers the same order for the same key, once', async () => {
    await priced();
    const { slug, variantId } = await hoodie('Nuit');
    const bag = secret();
    await add(bag, slug).expect(200);
    const body = form(97_000);
    const first = (await place(bag, body).expect(201)).body as StoreOrderPlaced;
    const again = (await place(bag, body).expect(201)).body as StoreOrderPlaced;
    expect(again).toEqual(first);
    expect(await t.prisma.order.count()).toBe(1);
    expect(await stock(variantId)).toBe(4);
  });

  it('gives the last piece to one only', async () => {
    await priced();
    const { slug, variantId } = await hoodie('Nuit', 1);
    // Two orders at once, both bags with the piece no longer held
    const [a, b] = [secret(), secret()];
    await add(a, slug).expect(200);
    await endHolds();
    await add(b, slug).expect(200);
    await endHolds();
    const both = await Promise.all([place(a, form(97_000)), place(b, form(97_000))]);
    expect(both.map((res) => res.status).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(both.find((res) => res.status === 409)!.body.reason).toBe('bagChanged');
    expect(await stock(variantId)).toBe(0);
    expect(await t.prisma.order.count()).toBe(1);

    // An order and another bag's add at once
    const other = await hoodie('Sable', 1);
    const [c, d] = [secret(), secret()];
    await add(c, other.slug).expect(200);
    await endHolds();
    const [ordered, added] = await Promise.all([place(c, form(97_000)), add(d, other.slug)]);
    expect([ordered.status, added.status].filter((status) => status < 300)).toHaveLength(1);
    expect(await stock(other.variantId)).toBeGreaterThanOrEqual(0);
  });

  it('orders pieces whose hold ended when they are still free', async () => {
    await priced();
    const { slug } = await hoodie('Nuit');
    const bag = secret();
    await add(bag, slug).expect(200);
    await endHolds();
    await place(bag, form(97_000)).expect(201);
  });

  it('refuses when a piece is no longer free or on sale, with the bag', async () => {
    await priced();
    const { id, slug, variantId } = await hoodie('Nuit', 1);
    const [mine, theirs] = [secret(), secret()];
    await add(mine, slug).expect(200);
    await endHolds();
    await add(theirs, slug).expect(200);
    const taken = (await place(mine, form(97_000)).expect(409)).body as StoreOrderRefusal;
    expect(taken).toMatchObject({ reason: 'bagChanged', bag: { lines: [{ state: 'unavailable' }] } });
    expect(await stock(variantId)).toBe(1);

    await t.prisma.product.update({ where: { id }, data: { status: 'draft' } });
    const gone = (await place(theirs, form(97_000)).expect(409)).body as StoreOrderRefusal;
    expect(gone).toMatchObject({ reason: 'bagChanged', bag: { lines: [{ state: 'gone' }] } });

    const empty = secret();
    await add(empty, (await hoodie('Sable')).slug).expect(200);
    await t.anonymous.put(`/api/store/bag/lines/${(await t.prisma.bagLine.findFirstOrThrow({ where: { bag: { tokenHash: { not: '' } }, variant: { productColour: { product: { name: 'Sable' } } } } })).id}`).set('X-Bag', empty).send({ quantity: 0 }).expect(200);
    expect((await place(empty, form(97_000)).expect(409)).body.reason).toBe('bagChanged');
    expect(await t.prisma.order.count()).toBe(0);
  });

  it('refuses a total that changed, with the new figures', async () => {
    await priced();
    const { id, slug, variantId } = await hoodie('Nuit');
    const bag = secret();
    await add(bag, slug).expect(200);
    await t.prisma.product.update({ where: { id }, data: { priceMillimes: 95_000 } });
    const refused = (await place(bag, form(97_000)).expect(409)).body as StoreOrderRefusal;
    expect(refused).toEqual({ reason: 'totalChanged', subtotalMillimes: 95_000, deliveryMillimes: 8_000, totalMillimes: 103_000 });
    expect(await stock(variantId)).toBe(5);
    await place(bag, form(103_000)).expect(201);
  });

  it('makes delivery free from the amount', async () => {
    await priced(undefined, 178_000);
    const { slug } = await hoodie('Nuit');
    const bag = secret();
    await add(bag, slug).expect(200);
    await add(bag, slug).expect(200);
    const placed = (await place(bag, form(178_000)).expect(201)).body as StoreOrderPlaced;
    expect(placed).toMatchObject({ deliveryMillimes: 0, totalMillimes: 178_000 });
  });

  it('refuses a governorate without a priced area', async () => {
    const { slug } = await hoodie('Nuit');
    const bag = secret();
    await add(bag, slug).expect(200);
    // As a fresh shop: Toute la Tunisie without a price
    expect((await place(bag, form(89_000)).expect(409)).body).toEqual({ reason: 'noDelivery' });
    await priced([{ governorates: ['tunis'], priceMillimes: 7_000 }, { governorates: ['gabes'], priceMillimes: null }]);
    expect((await place(bag, form(96_000, { governorate: 'sfax' })).expect(409)).body).toEqual({ reason: 'noDelivery' });
    expect((await place(bag, form(96_000, { governorate: 'gabes' })).expect(409)).body).toEqual({ reason: 'noDelivery' });
    await place(bag, form(96_000)).expect(201);
  });

  it('checks every field', async () => {
    await priced();
    const { slug } = await hoodie('Nuit');
    const bag = secret();
    await add(bag, slug).expect(200);
    for (const [field, value] of [['phone', '123'], ['email', 'ali'], ['governorate', 'paris'], ['postalCode', '12'], ['firstName', ''], ['key', 'x']] as const) {
      const res = await place(bag, form(97_000, { [field]: value })).expect(400);
      expect(res.body.issues.map((issue: { path: string }) => issue.path)).toContain(field);
    }
    await t.anonymous.post('/api/store/orders').send(form(97_000)).expect(400);
    await place(secret(), form(97_000)).expect(404);
  });

  it('limits the tries of one connection', async () => {
    const bag = secret();
    for (let index = 0; index < 30; index += 1) await place(bag, form(1)).expect(404);
    await place(bag, form(1)).expect(429);
  });

  it('sends the customer and the team their e-mails, and notes a failure without undoing the order', async () => {
    await priced();
    const { slug } = await hoodie('Nuit');
    const bag = secret();
    await add(bag, slug).expect(200);
    await place(bag, form(97_000, { locale: 'en' })).expect(201);
    await t.app.get(OrderMailer).settled();
    expect(mail.sent.map((sent) => [sent.to, sent.subject, sent.replyTo])).toEqual([
      ['ali@exemple.tn', 'Your order TV-1001 is received', 'contact@tuni-vibe.com'],
      ['sadek@example.tn', 'Nouvelle commande TV-1001 · 97 TND', undefined],
    ]);

    const second = secret();
    await add(second, slug).expect(200);
    mail.failNext = true;
    await place(second, form(97_000)).expect(201);
    await t.app.get(OrderMailer).settled();
    // Written within the same millisecond at times: their order isn't checked
    const events = await t.prisma.orderEvent.findMany({ where: { order: { number: 1002 } } });
    expect(events.map((event) => [event.type, event.detail])).toHaveLength(3);
    expect(events.map((event) => [event.type, event.detail])).toEqual(
      expect.arrayContaining([
        ['placed', {}],
        ['emailFailed', { email: 'received' }],
        ['emailSent', { email: 'team' }],
      ]),
    );
  });

  it('answers the customer without waiting for the e-mails', async () => {
    await priced();
    const { slug } = await hoodie('Nuit');
    const bag = secret();
    await add(bag, slug).expect(200);
    let open!: () => void;
    mail.gate = new Promise((resolve) => {
      open = resolve;
    });
    const answered = await Promise.race([
      place(bag, form(97_000)).then((res) => res.status),
      new Promise((resolve) => setTimeout(() => resolve('still waiting'), 2_000)),
    ]);
    expect(mail.sent).toEqual([]);
    open();
    expect(answered).toBe(201);
    await t.app.get(OrderMailer).settled();
    expect(mail.sent.map((sent) => sent.to)).toEqual(['ali@exemple.tn', 'sadek@example.tn']);
  });
});
