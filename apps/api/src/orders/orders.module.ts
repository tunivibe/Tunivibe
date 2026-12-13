import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BagModule } from '../bag/bag.module.js';
import { EmailModule } from '../email/email.module.js';
import { PhotosModule } from '../photos/photos.module.js';
import { SettingsModule } from '../settings/settings.module.js';
import { CheckoutController } from './checkout.controller.js';
import { CheckoutService } from './checkout.service.js';
import { OrderMailer } from './order-mailer.js';

/** Orders (features/orders.md): placing them from the bag, and the team's orders. */
@Module({
  imports: [AuthModule, BagModule, EmailModule, PhotosModule, SettingsModule],
  controllers: [CheckoutController],
  providers: [CheckoutService, OrderMailer],
  exports: [OrderMailer],
})
export class OrdersModule {}
