import { BadRequestException, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { bagSecretSchema } from '@tunivibe/schemas';
import type { Request } from 'express';

/** The bag's secret from `X-Bag`, checked here: NestJS runs no pipe on headers. */
export const BagSecret = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  const result = bagSecretSchema.safeParse(context.switchToHttp().getRequest<Request>().headers['x-bag']);
  if (!result.success) throw new BadRequestException({ message: 'Invalid input', issues: [{ path: 'x-bag', message: 'Invalid bag secret' }] });
  return result.data;
});
