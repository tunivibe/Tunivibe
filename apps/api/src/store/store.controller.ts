import { Controller, Get, Header, NotFoundException, Param, Query } from '@nestjs/common';
import {
  storeHomeQuerySchema,
  storeHoodieParamsSchema,
  storeShopQuerySchema,
  type StoreHome,
  type StoreHomeQuery,
  type StoreHoodieParams,
  type StoreHoodiePage,
  type StoreNextDrop,
  type StoreShop,
  type StoreShopQuery,
} from '@tunivibe/schemas';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { StoreService } from './store.service.js';

/**
 * The store's public routes (features/home.md, features/shop.md, features/hoodie-page.md). No sign-in, read only, never cached:
 * a release must be seen at once. The moment is read once per request.
 */
@Controller('store')
export class StoreController {
  constructor(private readonly store: StoreService) {}

  @Get('next-drop')
  @Header('Cache-Control', 'no-store')
  async nextDrop(): Promise<StoreNextDrop> {
    const now = new Date();
    return { now: now.toISOString(), next: await this.store.nextDrop(now) };
  }

  @Get('home')
  @Header('Cache-Control', 'no-store')
  home(@Query(new ZodValidationPipe(storeHomeQuerySchema)) query: StoreHomeQuery): Promise<StoreHome> {
    return this.store.home(new Date(), query.near);
  }

  @Get('hoodies')
  @Header('Cache-Control', 'no-store')
  hoodies(@Query(new ZodValidationPipe(storeShopQuerySchema)) query: StoreShopQuery): Promise<StoreShop> {
    return this.store.shop(new Date(), query.for);
  }

  /** The same 404 for a draft, a hoodie of a drop not out and an unknown address: nothing can be guessed. */
  @Get('hoodies/:slug')
  @Header('Cache-Control', 'no-store')
  async hoodie(@Param(new ZodValidationPipe(storeHoodieParamsSchema)) params: StoreHoodieParams): Promise<StoreHoodiePage> {
    const page = await this.store.hoodie(new Date(), params.slug);
    if (!page) throw new NotFoundException();
    return page;
  }
}
