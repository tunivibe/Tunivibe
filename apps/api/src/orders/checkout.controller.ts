import { Body, Controller, Header, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { checkoutSchema, ORDER_LIMITS, type CheckoutOrder, type StoreOrderPlaced } from '@tunivibe/schemas';
import { BagSecret } from '../bag/bag-secret.decorator.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { CheckoutService } from './checkout.service.js';
import { OrderThrottlerGuard } from './order-throttler.guard.js';

/** Placing an order from the bag (features/orders.md): public, reached by the bag's secret, never cached. */
@Controller('store/orders')
export class CheckoutController {
  constructor(private readonly checkout: CheckoutService) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  @UseGuards(OrderThrottlerGuard)
  @Throttle({ default: { limit: ORDER_LIMITS.triesPer10Minutes, ttl: 10 * 60_000 } })
  place(@BagSecret() secret: string, @Body(new ZodValidationPipe(checkoutSchema)) body: CheckoutOrder): Promise<StoreOrderPlaced> {
    return this.checkout.place(secret, body, new Date());
  }
}
