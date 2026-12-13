import { orderEmail, type OrderForEmail } from './order-emails.js';

const order: OrderForEmail = {
  number: 1001,
  locale: 'fr',
  firstName: 'Ali',
  lastName: 'Ben Salah',
  email: 'ali@exemple.tn',
  phone: '22345678',
  address: '12 rue de Marseille',
  city: 'Tunis',
  governorate: 'tunis',
  postalCode: '1000',
  lines: [
    { name: 'Hoodie Nuit', line: 'Ma phrase', colourNameFr: 'Noir', colourNameEn: 'Black', size: 'm', quantity: 2, priceMillimes: 89_500 },
    { name: 'Hoodie Sable', line: null, colourNameFr: 'Camel', colourNameEn: 'Camel', size: 'l', quantity: 1, priceMillimes: 95_000 },
  ],
  subtotalMillimes: 274_000,
  deliveryMillimes: 8_000,
  totalMillimes: 282_000,
  deliveryDaysFrom: 2,
  deliveryDaysTo: 4,
  deliveryCompany: null,
  trackingNumber: null,
};
const contact = { email: 'contact@tuni-vibe.com', phone: '71234567' };
const DASHBOARD = 'https://admin.tuni-vibe.com';

describe('order e-mails', () => {
  it.each([
    ['received', 'Ta commande TV-1001 est reçue', 'Your order TV-1001 is received'],
    ['confirmed', 'Ta commande TV-1001 est confirmée', 'Your order TV-1001 is confirmed'],
    ['shipped', 'Ta commande TV-1001 est en route', 'Your order TV-1001 is on its way'],
    ['cancelled', 'Ta commande TV-1001 est annulée', 'Your order TV-1001 is cancelled'],
  ] as const)('names the %s e-mail in the customer\'s language', (kind, fr, en) => {
    expect(orderEmail(kind, order, contact, DASHBOARD).subject).toBe(fr);
    expect(orderEmail(kind, { ...order, locale: 'en' }, contact, DASHBOARD).subject).toBe(en);
  });

  it('gives the pieces, totals, address and how to reach the shop when received', () => {
    const { text } = orderEmail('received', order, contact, DASHBOARD);
    expect(text).toContain('Salut Ali,');
    expect(text).toContain('22 345 678');
    expect(text).toContain('Hoodie Nuit · Noir, taille M, quantité 2 · 179 TND');
    expect(text).toContain('Hoodie Sable · Camel, taille L, quantité 1 · 95 TND');
    expect(text).toContain('Sous-total : 274 TND');
    expect(text).toContain('Livraison : 8 TND');
    expect(text).toContain('Total : 282 TND');
    expect(text).toContain('Ali Ben Salah, 12 rue de Marseille, Tunis, Tunis, 1000');
    expect(text).toContain('Tu paies 282 TND à la livraison.');
    expect(text).toContain('contact@tuni-vibe.com');
    expect(text).toContain('71 234 567');
    const english = orderEmail('received', { ...order, locale: 'en' }, contact, DASHBOARD).text;
    expect(english).toContain('Hoodie Nuit · Black, size M, quantity 2 · 179 TND');
    expect(english).toContain('Delivery: 8 TND');
  });

  it('uses the brand colours', () => {
    const { html } = orderEmail('received', order, contact, DASHBOARD);
    expect(html).toContain('background:#F1E9DD;color:#332824');
    expect(orderEmail('team', order, contact, DASHBOARD).html).toContain('background:#9B1B30;color:#F1E9DD');
  });

  it('puts each total on its own line in the HTML', () => {
    const { html } = orderEmail('received', order, contact, DASHBOARD);
    expect(html).toMatch(/Sous-total[^<]*<br>Livraison[^<]*<br>Total/);
  });

  it('says free delivery, and leaves out a contact detail not set', () => {
    const { text } = orderEmail('received', { ...order, deliveryMillimes: 0, totalMillimes: 274_000 }, { email: null, phone: '71234567' }, DASHBOARD);
    expect(text).toContain('Livraison : offerte');
    expect(text).not.toContain('null');
    expect(text).toContain('71 234 567');
  });

  it('gives the delivery time once confirmed', () => {
    expect(orderEmail('confirmed', order, contact, DASHBOARD).text).toContain('2 à 4 jours ouvrés');
    expect(orderEmail('confirmed', { ...order, locale: 'en' }, contact, DASHBOARD).text).toContain('2 to 4 working days');
  });

  it('gives the company, the number and a tracking link when shipped', () => {
    const shipped = { ...order, deliveryCompany: { name: 'Intigo', trackingUrl: 'https://exemple.tn/suivi/{numero}' }, trackingNumber: 'AB 12' };
    const { text, html } = orderEmail('shipped', shipped, contact, DASHBOARD);
    expect(text).toContain('Intigo');
    expect(text).toContain('AB 12');
    expect(text).toContain('https://exemple.tn/suivi/AB%2012');
    expect(html).toContain('href="https://exemple.tn/suivi/AB%2012"');
    expect(orderEmail('shipped', { ...shipped, deliveryCompany: { name: 'Rapid-Poste', trackingUrl: null } }, contact, DASHBOARD).text).not.toContain('http');
  });

  it("links the team's e-mail to the order's page", () => {
    const { subject, text, html } = orderEmail('team', { ...order, locale: 'en' }, contact, DASHBOARD);
    expect(subject).toBe('Nouvelle commande TV-1001 · 282 TND');
    expect(text).toContain('Ali Ben Salah');
    expect(text).toContain('22 345 678');
    expect(html).toContain(`href="${DASHBOARD}/commandes/TV-1001"`);
  });

  it("escapes the customer's words in the HTML, and keeps them in the text", () => {
    const odd = { ...order, firstName: '<b>Ali</b>', address: 'نهج <script>alert(1)</script> "12"' };
    const { html, text } = orderEmail('received', odd, contact, DASHBOARD);
    expect(html).not.toContain('<b>Ali</b>');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;b&gt;Ali&lt;/b&gt;');
    expect(html).toContain('نهج');
    expect(text).toContain('<b>Ali</b>');
    expect(text).toContain('نهج <script>alert(1)</script> "12"');
  });
});
