import { formatPhone, governorateName, orderLabel, tunisParts, type Governorate, type OrderStatus, type Size } from '@tunivibe/schemas';

/** One order as the export writes it (features/orders.md, "Exporter"). */
export interface CsvOrder {
  number: number;
  createdAt: Date;
  status: OrderStatus;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  governorate: Governorate;
  postalCode: string | null;
  lines: { name: string; colourNameFr: string; size: Size; quantity: number }[];
  subtotalMillimes: number;
  deliveryMillimes: number;
  totalMillimes: number;
  deliveryCompany: string | null;
  trackingNumber: string | null;
}

const STATUS: Record<OrderStatus, string> = {
  toConfirm: 'À confirmer',
  beingPrepared: 'En préparation',
  onItsWay: 'En route',
  delivered: 'Livrée',
  returned: 'Retournée',
  cancelled: 'Annulée',
};
const COLUMNS = ['Commande', 'Date', 'Statut', 'Client', 'Téléphone', 'E-mail', 'Adresse', 'Ville', 'Gouvernorat', 'Code postal', 'Articles', 'Sous-total', 'Livraison', 'Total', 'Paiement', 'Transporteur', 'Numéro de suivi'];

/**
 * A value as French Excel reads it: a text that would start a formula (=, +, -, @, a tab or a return,
 * after any spaces, or their full-width forms) gets a ' first, so Excel shows it instead of running it;
 * then quoted when it holds a semicolon, a quote or a line break. Amounts and dates never start so.
 */
const cell = (value: string) => {
  const safe = /^[\s]*[=+\-@\t\r＝＋－＠]/.test(value) ? `'${value}` : value;
  return /[;"\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};
/** 184500 → "184,500": a number French Excel can add up. */
const amount = (millimes: number) => (millimes / 1000).toFixed(3).replace('.', ',');
const date = (moment: Date) => {
  const { day, hour } = tunisParts(moment.toISOString());
  const [year, month, dayOfMonth] = day.split('-');
  return `${dayOfMonth}/${month}/${year} ${hour}`;
};

/** The orders as a CSV file: marked as UTF-8 so French Excel keeps the accents, semicolons between columns. */
export function ordersCsv(orders: CsvOrder[]): string {
  const rows = orders.map((order) =>
    [
      orderLabel(order.number),
      date(order.createdAt),
      STATUS[order.status],
      `${order.firstName} ${order.lastName}`,
      formatPhone(order.phone),
      order.email,
      order.address,
      order.city,
      governorateName(order.governorate, 'fr'),
      order.postalCode ?? '',
      order.lines.map((line) => `${line.name} (${line.colourNameFr}, ${line.size.toUpperCase()}) × ${line.quantity}`).join(' + '),
      amount(order.subtotalMillimes),
      amount(order.deliveryMillimes),
      amount(order.totalMillimes),
      'Paiement à la livraison',
      order.deliveryCompany ?? '',
      order.trackingNumber ?? '',
    ]
      .map(cell)
      .join(';'),
  );
  return `﻿${[COLUMNS.join(';'), ...rows].join('\r\n')}\r\n`;
}
