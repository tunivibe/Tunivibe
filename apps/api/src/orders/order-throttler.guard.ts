import { Injectable, type ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/** One count, per connection, for placing orders (features/orders.md): 30 tries in 10 minutes. */
@Injectable()
export class OrderThrottlerGuard extends ThrottlerGuard {
  protected generateKey(_context: ExecutionContext, suffix: string, name: string): string {
    return `orders:${name}:${suffix}`;
  }
}
