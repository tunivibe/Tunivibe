import { formatPhone, formatPrice, governorateName, orderLabel, type Governorate, type OrderEmail, type OrderLineCopy } from '@tunivibe/schemas';
import { escapeHtml, type EmailContent } from '../email/templates.js';

/** What an order's e-mails need to know (features/orders.md, "The e-mails"). */
export interface OrderForEmail {
  number: number;
  locale: 'fr' | 'en';
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  governorate: Governorate;
  postalCode: string | null;
  lines: OrderLineCopy[];
  subtotalMillimes: number;
  deliveryMillimes: number;
  totalMillimes: number;
  deliveryDaysFrom: number;
  deliveryDaysTo: number;
  deliveryCompany: { name: string; trackingUrl: string | null } | null;
  trackingNumber: string | null;
}

export interface ShopContact {
  email: string | null;
  phone: string | null;
}

type Language = 'fr' | 'en';

/** One paragraph, written once as plain text; the HTML escapes it. */
interface Part {
  text: string;
  /** A list of lines under the paragraph */
  list?: string[];
}

function layout(parts: Part[], button: { label: string; link: string } | null, language: Language): string {
  const body = parts
    .map((part) => {
      // A line break of the text stays one in the HTML (the totals, one per line)
      const paragraph = part.text ? `<p style="margin:0 0 16px">${escapeHtml(part.text).replaceAll('\n', '<br>')}</p>` : '';
      const list = part.list?.length
        ? `<ul style="margin:0 0 16px;padding-left:20px">${part.list.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
        : '';
      return paragraph + list;
    })
    .join('');
  const action = button
    ? `<p style="margin:24px 0"><a href="${escapeHtml(button.link)}" style="display:inline-block;padding:14px 24px;background:#722F37;color:#EDE6DA;font-weight:bold;text-decoration:none;border-radius:2px">${escapeHtml(button.label)}</a></p>`
    : '';
  return `<!doctype html><html lang="${language}"><body style="margin:0;padding:32px 16px;background:#EDE6DA;color:#342B29;font-family:Arial,sans-serif;font-size:16px;line-height:1.5">
<div style="max-width:520px;margin:0 auto">
<p style="margin:0 0 24px;font-size:28px;font-weight:bold;letter-spacing:1px">TUNIVIBE</p>
${body}${action}
</div></body></html>`;
}

function asText(parts: Part[], button: { label: string; link: string } | null): string {
  const lines = parts.flatMap((part) => [...(part.text ? [part.text] : []), ...(part.list ?? []).map((item) => `- ${item}`), '']);
  if (button) lines.push(`${button.label} : ${button.link}`);
  return lines.join('\n').trim();
}

const words = {
  fr: {
    hello: (name: string) => `Salut ${name},`,
    piece: (line: OrderLineCopy) => `${line.name} · ${line.colourNameFr}, taille ${line.size.toUpperCase()}, quantité ${line.quantity}`,
    subtotal: 'Sous-total',
    delivery: 'Livraison',
    free: 'offerte',
    total: 'Total',
    deliveredTo: 'Livraison à',
    pay: (total: string) => `Tu paies ${total} à la livraison.`,
    days: (from: number, to: number) => (from === to ? `${from} jours ouvrés` : `${from} à ${to} jours ouvrés`),
    contact: (email: string | null, phone: string | null) =>
      email && phone
        ? `Une question ? Écris-nous à ${email} ou appelle-nous au ${phone}.`
        : email
          ? `Une question ? Écris-nous à ${email}.`
          : phone
            ? `Une question ? Appelle-nous au ${phone}.`
            : '',
    received: {
      subject: (label: string) => `Ta commande ${label} est reçue`,
      lead: (phone: string) => `Merci pour ta commande ! On t'appelle bientôt au ${phone} pour la confirmer, puis on prépare ton colis.`,
    },
    confirmed: {
      subject: (label: string) => `Ta commande ${label} est confirmée`,
      lead: (days: string) => `Ta commande est confirmée : on prépare ton colis. Livraison en ${days}.`,
    },
    shipped: {
      subject: (label: string) => `Ta commande ${label} est en route`,
      lead: (company: string, number: string) => `Ton colis est en route avec ${company}. Numéro de suivi : ${number}.`,
      track: 'Suivre mon colis',
    },
    cancelled: {
      subject: (label: string) => `Ta commande ${label} est annulée`,
      lead: (label: string) => `Ta commande ${label} a été annulée.`,
      mistake: (phone: string | null) => (phone ? `Si c'est une erreur, réponds à cet e-mail ou appelle-nous au ${phone}.` : "Si c'est une erreur, réponds à cet e-mail."),
    },
  },
  en: {
    hello: (name: string) => `Hi ${name},`,
    piece: (line: OrderLineCopy) => `${line.name} · ${line.colourNameEn}, size ${line.size.toUpperCase()}, quantity ${line.quantity}`,
    subtotal: 'Subtotal',
    delivery: 'Delivery',
    free: 'free',
    total: 'Total',
    deliveredTo: 'Delivered to',
    pay: (total: string) => `You pay ${total} on delivery.`,
    days: (from: number, to: number) => (from === to ? `${from} working days` : `${from} to ${to} working days`),
    contact: (email: string | null, phone: string | null) =>
      email && phone
        ? `A question? Write to us at ${email} or call us at ${phone}.`
        : email
          ? `A question? Write to us at ${email}.`
          : phone
            ? `A question? Call us at ${phone}.`
            : '',
    received: {
      subject: (label: string) => `Your order ${label} is received`,
      lead: (phone: string) => `Thank you for your order! We'll call you soon at ${phone} to confirm it, then prepare your parcel.`,
    },
    confirmed: {
      subject: (label: string) => `Your order ${label} is confirmed`,
      lead: (days: string) => `Your order is confirmed: we're preparing your parcel. Delivery in ${days}.`,
    },
    shipped: {
      subject: (label: string) => `Your order ${label} is on its way`,
      lead: (company: string, number: string) => `Your parcel is on its way with ${company}. Tracking number: ${number}.`,
      track: 'Track my parcel',
    },
    cancelled: {
      subject: (label: string) => `Your order ${label} is cancelled`,
      lead: (label: string) => `Your order ${label} was cancelled.`,
      mistake: (phone: string | null) => (phone ? `If this is a mistake, reply to this email or call us at ${phone}.` : 'If this is a mistake, reply to this email.'),
    },
  },
} as const;

/** "Sous-total : 274,000 TND" in French, "Subtotal: 274.000 TND" in English. */
const labelled = (language: Language, label: string, value: string) => (language === 'fr' ? `${label} : ${value}` : `${label}: ${value}`);

/** The tracking link of a company, with the number in it; null without one. */
export function trackingLink(company: { trackingUrl: string | null } | null, number: string | null): string | null {
  if (!company?.trackingUrl || !number) return null;
  return company.trackingUrl.replaceAll('{numero}', encodeURIComponent(number));
}

/** One of an order's e-mails: the customer's in their language, the team's in French. */
export function orderEmail(kind: OrderEmail, order: OrderForEmail, contact: ShopContact, dashboardUrl: string): EmailContent {
  const label = orderLabel(order.number);
  const language: Language = kind === 'team' ? 'fr' : order.locale;
  const w = words[language];
  const price = (millimes: number) => formatPrice(millimes, language);
  const shopPhone = contact.phone ? formatPhone(contact.phone) : null;
  const contactLine: Part = { text: w.contact(contact.email, shopPhone) };
  const pieces: Part = { text: '', list: order.lines.map((line) => `${w.piece(line)} · ${price(line.priceMillimes * line.quantity)}`) };
  const totals: Part = {
    text: [
      labelled(language, w.subtotal, price(order.subtotalMillimes)),
      labelled(language, w.delivery, order.deliveryMillimes === 0 ? w.free : price(order.deliveryMillimes)),
      labelled(language, w.total, price(order.totalMillimes)),
    ].join('\n'),
  };
  const address = [
    `${order.firstName} ${order.lastName}`,
    order.address,
    order.city,
    governorateName(order.governorate, language),
    ...(order.postalCode ? [order.postalCode] : []),
  ].join(', ');

  let subject: string;
  let parts: Part[];
  let button: { label: string; link: string } | null = null;
  if (kind === 'received') {
    subject = w.received.subject(label);
    parts = [
      { text: w.hello(order.firstName) },
      { text: w.received.lead(formatPhone(order.phone)) },
      pieces,
      totals,
      { text: labelled(language, w.deliveredTo, address) },
      { text: w.pay(price(order.totalMillimes)) },
      contactLine,
    ];
  } else if (kind === 'confirmed') {
    subject = w.confirmed.subject(label);
    parts = [
      { text: w.hello(order.firstName) },
      { text: w.confirmed.lead(w.days(order.deliveryDaysFrom, order.deliveryDaysTo)) },
      pieces,
      { text: w.pay(price(order.totalMillimes)) },
      contactLine,
    ];
  } else if (kind === 'shipped') {
    subject = w.shipped.subject(label);
    const link = trackingLink(order.deliveryCompany, order.trackingNumber);
    parts = [
      { text: w.hello(order.firstName) },
      { text: w.shipped.lead(order.deliveryCompany?.name ?? '', order.trackingNumber ?? '') },
      { text: w.pay(price(order.totalMillimes)) },
      contactLine,
    ];
    if (link) button = { label: w.shipped.track, link };
  } else if (kind === 'cancelled') {
    subject = w.cancelled.subject(label);
    parts = [{ text: w.hello(order.firstName) }, { text: w.cancelled.lead(label) }, { text: w.cancelled.mistake(shopPhone) }];
  } else {
    subject = `Nouvelle commande ${label} · ${formatPrice(order.totalMillimes, 'fr')}`;
    parts = [
      { text: `Nouvelle commande ${label}, paiement à la livraison.` },
      { text: `Client : ${order.firstName} ${order.lastName}, ${formatPhone(order.phone)}, ${order.city} (${governorateName(order.governorate, 'fr')})` },
      pieces,
      totals,
    ];
    button = { label: 'Voir la commande', link: `${dashboardUrl}/commandes/${label}` };
  }
  const shown = parts.filter((part) => part.text || part.list?.length);
  return { subject, html: layout(shown, button, language), text: asText(shown, button) };
}
