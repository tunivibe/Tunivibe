import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  addBagLineSchema,
  BAG_LIMITS,
  setBagQuantitySchema,
  type AddBagLineInput,
  type SetBagQuantityInput,
  type StoreBag,
} from '@tunivibe/schemas';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { BagSecret } from './bag-secret.decorator.js';
import { BagThrottlerGuard } from './bag-throttler.guard.js';
import { BagService } from './bag.service.js';

const holding = { default: { limit: BAG_LIMITS.actionsPer10Minutes, ttl: 10 * 60_000 } };

/** The customer's bag (features/bag.md): public, reached by its secret in `X-Bag`, never cached. */
@Controller('store/bag')
export class BagController {
  constructor(private readonly bags: BagService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  get(@BagSecret() secret: string): Promise<StoreBag> {
    return this.bags.get(secret, new Date());
  }

  @Post('lines')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @UseGuards(BagThrottlerGuard)
  @Throttle(holding)
  add(@BagSecret() secret: string, @Body(new ZodValidationPipe(addBagLineSchema)) body: AddBagLineInput): Promise<StoreBag> {
    return this.bags.add(secret, body, new Date());
  }

  @Put('lines/:id')
  @Header('Cache-Control', 'no-store')
  @UseGuards(BagThrottlerGuard)
  @Throttle(holding)
  setQuantity(
    @BagSecret() secret: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(setBagQuantitySchema)) body: SetBagQuantityInput,
  ): Promise<StoreBag> {
    return this.bags.setQuantity(secret, id, body.quantity, new Date());
  }

  @Post('hold')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @UseGuards(BagThrottlerGuard)
  @Throttle(holding)
  hold(@BagSecret() secret: string): Promise<StoreBag> {
    return this.bags.hold(secret, new Date());
  }
}
