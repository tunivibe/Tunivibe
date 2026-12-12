import { Injectable, type ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/** One count, per connection, for every action that holds pieces (features/bag.md): 60 in 10 minutes. */
@Injectable()
export class BagThrottlerGuard extends ThrottlerGuard {
  protected generateKey(_context: ExecutionContext, suffix: string, name: string): string {
    return `bag-holds:${name}:${suffix}`;
  }
}
