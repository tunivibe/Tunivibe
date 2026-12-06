import { ForbiddenException, Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { ENV, type Env } from '../config/env.js';

/**
 * Requests that change something must come from the dashboard: a browser always
 * sends the Origin header with them, so a forged request from another site is refused.
 */
@Injectable()
export class SameOriginGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (request.method === 'GET' || request.method === 'HEAD') return true;
    const origin = request.headers.origin;
    if (origin && origin !== this.env.dashboardUrl) throw new ForbiddenException();
    return true;
  }
}
