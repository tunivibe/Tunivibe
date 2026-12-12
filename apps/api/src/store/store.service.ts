import { Injectable } from '@nestjs/common';
import { HOME_LIMITS, type ShopDoor, type StoreAnnouncement, type StoreHome, type StoreHoodiePage, type StoreShop } from '@tunivibe/schemas';
import { onSale, statusesOf, withOnline } from '../drops/release.js';
import { PhotosService } from '../photos/photos.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { wholeProduct } from '../products/products.service.js';
import { isSellable, mainPhoto, toHoodieDetail, toShopHoodie, toStoreHoodie, type Sellable } from './cards.js';
import { heldPieces } from '../bag/holds.js';
import { alsoLike, chooseSides, homeOrder } from './order.js';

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

  /** Every hoodie on sale, the drop the store shows, and the next announced drop. */
  private async onSaleNow(now: Date) {
    // The catalogue is small: every hoodie on sale is read once, and each page chooses from that list
    const [drops, onSaleNow, next, held] = await Promise.all([
      this.prisma.drop.findMany({ include: withOnline }),
      this.prisma.product.findMany({ where: onSale(now), include: wholeProduct }),
      this.nextDrop(now),
      // The pieces held in bags count as sold out on every page (features/bag.md)
      heldPieces(this.prisma, now),
    ]);
    const statuses = statusesOf(drops, now);
    const shownDrop = drops.find((drop) => statuses.get(drop.id) === 'live') ?? null;
    return { hoodies: onSaleNow.filter(isSellable), shownDrop, next, held };
  }

  /**
   * The hoodies behind one of the shop's doors (features/shop.md): Homme and Femme take
   * Mixte hoodies too; Nouveau drop only the shown drop's. The store filters and sorts.
   */
  async shop(now: Date, door: ShopDoor): Promise<StoreShop> {
    const { hoodies, shownDrop, next, held } = await this.onSaleNow(now);
    const shownId = shownDrop?.id ?? null;
    const behind = (product: Sellable) =>
      door === 'drop' ? shownId !== null && product.dropId === shownId : product.audience === door || product.audience === 'unisex';
    return {
      now: now.toISOString(),
      drop: door === 'drop' && shownDrop ? { name: shownDrop.name, introFr: shownDrop.introFr, introEn: shownDrop.introEn } : null,
      next,
      hoodies: homeOrder(hoodies.filter(behind), shownId, now).map((product) =>
        toShopHoodie(product, now, shownId, (photo) => this.photos.toDto(photo), door === 'drop', held),
      ),
    };
  }

  /**
   * The hoodie on sale at this address, with "Tu aimeras aussi" (features/hoodie-page.md);
   * null for a draft, a hoodie of a drop not out and an unknown address alike.
   */
  async hoodie(now: Date, slug: string): Promise<StoreHoodiePage | null> {
    const { hoodies, shownDrop, held } = await this.onSaleNow(now);
    const found = hoodies.find((product) => product.slug === slug);
    if (!found) return null;
    const shownId = shownDrop?.id ?? null;
    const toDto = (photo: Parameters<PhotosService['toDto']>[0]) => this.photos.toDto(photo);
    return {
      now: now.toISOString(),
      hoodie: toHoodieDetail(found, toDto, held),
      alsoLike: alsoLike(hoodies, found, shownId, now, held).map((product) => toShopHoodie(product, now, shownId, toDto, false, held)),
    };
  }

  /** `near`: the address of the close-up's hoodie, answered only when it is on sale. */
  async home(now: Date, near?: string): Promise<StoreHome> {
    const { hoodies, shownDrop, next, held } = await this.onSaleNow(now);
    const card = (product: Sellable) => toStoreHoodie(product, (photo) => this.photos.toDto(photo), held);
    const photoOf = (product: Sellable | null) => {
      const photo = product && mainPhoto(product);
      return photo ? this.photos.toDto(photo) : null;
    };
    const ordered = homeOrder(hoodies, shownDrop?.id ?? null, now);
    const sides = chooseSides(ordered);
    const nearOne = near === undefined ? undefined : hoodies.find((product) => product.slug === near);

    return {
      now: now.toISOString(),
      shown: shownDrop && {
        name: shownDrop.name,
        introFr: shownDrop.introFr,
        introEn: shownDrop.introEn,
        hoodies: ordered
          .filter((product) => product.dropId === shownDrop.id)
          .slice(0, HOME_LIMITS.hoodies)
          .map(card),
      },
      latest: shownDrop ? [] : ordered.slice(0, HOME_LIMITS.hoodies).map(card),
      next,
      lines: ordered
        .flatMap((product) => (product.line ? [{ product, line: product.line }] : []))
        .slice(0, HOME_LIMITS.lines)
        .map(({ product, line }) => ({ slug: product.slug, name: product.name, line, lineSource: product.lineSource, photo: photoOf(product) })),
      sides: { men: photoOf(sides.men), women: photoOf(sides.women) },
      near: nearOne ? { slug: nearOne.slug, name: nearOne.name, priceMillimes: nearOne.priceMillimes } : null,
    };
  }
}
