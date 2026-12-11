import { Controller, Get, Header, Query } from '@nestjs/common';
import {
  storeHomeQuerySchema,
  storeShopQuerySchema,
  type StoreHome,
  type StoreHomeQuery,
  type StoreNextDrop,
  type StoreShop,
  type StoreShopQuery,
} from '@tunivibe/schemas';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { StoreService } from './store.service.js';

/**
 * The store's public routes (features/home.md, features/shop.md). No sign-in, read only, never cached:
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
}
