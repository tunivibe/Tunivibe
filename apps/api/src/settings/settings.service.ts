import { Injectable } from '@nestjs/common';
import type { Governorate, SettingsDto, StoreDelivery } from '@tunivibe/schemas';
import { PrismaService } from '../prisma/prisma.service.js';

/** Réglages (features/orders.md, "The owner: Réglages"): the shop's details, delivery areas and companies. */
@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<SettingsDto> {
    const [row, areas, companies] = await Promise.all([
      this.prisma.storeSettings.findUnique({ where: { id: 1 } }),
      this.prisma.deliveryArea.findMany({ orderBy: { position: 'asc' } }),
      this.prisma.deliveryCompany.findMany({ orderBy: { position: 'asc' } }),
    ]);
    return {
      contactEmail: row?.contactEmail ?? null,
      contactPhone: row?.contactPhone ?? null,
      instagram: row?.instagram ?? null,
      freeDeliveryFromMillimes: row?.freeDeliveryFromMillimes ?? null,
      returnDays: row?.returnDays ?? null,
      areas: areas.map((area) => ({
        id: area.id,
        name: area.name,
        governorates: area.governorates as Governorate[],
        daysFrom: area.daysFrom,
        daysTo: area.daysTo,
        priceMillimes: area.priceMillimes,
      })),
      companies: companies.map((company) => ({ id: company.id, name: company.name, trackingUrl: company.trackingUrl, hidden: company.hiddenAt !== null })),
    };
  }

  /** Saves the whole of Réglages at once: areas replaced in order; a company left out is deleted, or hidden if an order has it. */
  async save(input: SettingsDto): Promise<SettingsDto> {
    const { areas, companies, ...details } = input;
    await this.prisma.$transaction(async (tx) => {
      await tx.storeSettings.upsert({ where: { id: 1 }, create: { id: 1, ...details }, update: details });

      await tx.deliveryArea.deleteMany();
      await tx.deliveryArea.createMany({
        data: areas.map(({ id, ...area }, position) => ({ ...(id ? { id } : {}), ...area, position })),
      });

      const existing = new Map((await tx.deliveryCompany.findMany()).map((company) => [company.id, company]));
      const kept = new Set<string>();
      for (const [position, { id, hidden, ...company }] of companies.entries()) {
        const before = id ? existing.get(id) : undefined;
        const hiddenAt = hidden ? (before?.hiddenAt ?? new Date()) : null;
        if (before) {
          kept.add(before.id);
          await tx.deliveryCompany.update({ where: { id: before.id }, data: { ...company, position, hiddenAt } });
        } else {
          await tx.deliveryCompany.create({ data: { ...company, position, hiddenAt } });
        }
      }
      for (const company of existing.values()) {
        if (kept.has(company.id)) continue;
        const used = await tx.order.count({ where: { deliveryCompanyId: company.id } });
        if (used) await tx.deliveryCompany.update({ where: { id: company.id }, data: { hiddenAt: company.hiddenAt ?? new Date(), position: companies.length + company.position } });
        else await tx.deliveryCompany.delete({ where: { id: company.id } });
      }
    });
    return this.get();
  }

  /** What the store's checkout needs: each governorate of a priced area, and the free delivery amount. */
  async storeDelivery(): Promise<StoreDelivery> {
    const [row, areas] = await Promise.all([
      this.prisma.storeSettings.findUnique({ where: { id: 1 } }),
      this.prisma.deliveryArea.findMany({ where: { priceMillimes: { not: null } }, orderBy: { position: 'asc' } }),
    ]);
    const governorates: StoreDelivery['governorates'] = {};
    for (const area of areas) {
      for (const key of area.governorates as Governorate[]) {
        governorates[key] = { area: area.name, daysFrom: area.daysFrom, daysTo: area.daysTo, priceMillimes: area.priceMillimes! };
      }
    }
    return { freeFromMillimes: row?.freeDeliveryFromMillimes ?? null, governorates };
  }

  /** The shop's contact details, for the e-mails and slips. */
  async contact(): Promise<{ email: string | null; phone: string | null }> {
    const row = await this.prisma.storeSettings.findUnique({ where: { id: 1 } });
    return { email: row?.contactEmail ?? null, phone: row?.contactPhone ?? null };
  }
}
