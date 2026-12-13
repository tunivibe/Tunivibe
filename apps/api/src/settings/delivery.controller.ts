import { Controller, Get, Header } from '@nestjs/common';
import type { StoreDelivery } from '@tunivibe/schemas';
import { SettingsService } from './settings.service.js';

/** The delivery the store's checkout shows: public, never cached. */
@Controller('store/delivery')
export class DeliveryController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  get(): Promise<StoreDelivery> {
    return this.settings.storeDelivery();
  }
}
