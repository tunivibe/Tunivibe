import { Injectable } from '@nestjs/common';
import { HOME_LIMITS, type StoreAnnouncement, type StoreHome } from '@tunivibe/schemas';
import { firstSeen, onSale, statusesOf, withOnline } from '../drops/release.js';
import { PhotosService } from '../photos/photos.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { wholeProduct } from '../products/products.service.js';
import { isSellable, toStoreHoodie, type Sellable } from './cards.js';

/**
 * What customers may read (features/home.md). Every hoodie goes through the one rule,
 * `onSale`, and of the next drop only what the team announced is given.
 */
@Injectable()
export class StoreService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotosService,
  ) {}

  /** The announced drop that comes out next. A drop whose time has passed is never announced. */
  async nextDrop(now: Date): Promise<StoreAnnouncement | null> {
    const drop = await this.prisma.drop.findFirst({
      where: { announced: true, releaseAt: { gt: now } },
      orderBy: { releaseAt: 'asc' },
      select: { name: true, introFr: true, introEn: true, releaseAt: true },
    });
    return drop?.releaseAt ? { name: drop.name, introFr: drop.introFr, introEn: drop.introEn, releaseAt: drop.releaseAt.toISOString() } : null;
  }

  async home(now: Date): Promise<StoreHome> {
    // The catalogue is small: every hoodie on sale is read once, and the page's parts are chosen from that list
    const [drops, onSaleNow, next] = await Promise.all([
      this.prisma.drop.findMany({ include: withOnline }),
      this.prisma.product.findMany({ where: onSale(now), include: wholeProduct }),
      this.nextDrop(now),
    ]);
    const hoodies = onSaleNow.filter(isSellable);
    const card = (product: Sellable) => toStoreHoodie(product, (photo) => this.photos.toDto(photo));
    const statuses = statusesOf(drops, now);
    const shownDrop = drops.find((drop) => statuses.get(drop.id) === 'live') ?? null;
    const seen = (product: Sellable) => firstSeen(product, now)?.getTime() ?? 0;

    return {
      now: now.toISOString(),
      shown: shownDrop && {
        name: shownDrop.name,
        introFr: shownDrop.introFr,
        introEn: shownDrop.introEn,
        hoodies: hoodies
          .filter((product) => product.dropId === shownDrop.id)
          .sort((a, b) => (a.dropPosition ?? 0) - (b.dropPosition ?? 0))
          .slice(0, HOME_LIMITS.hoodies)
          .map(card),
      },
      latest: shownDrop
        ? []
        : [...hoodies]
            .sort((a, b) => seen(b) - seen(a) || a.id.localeCompare(b.id))
            .slice(0, HOME_LIMITS.hoodies)
            .map(card),
      next,
      lines: [],
      sides: { men: null, women: null },
      near: null,
    };
  }
}
