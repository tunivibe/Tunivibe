import { ForbiddenException, Inject, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { ENV, type Env } from '../config/env.js';
import type { TeamMember } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ACCESS_COOKIE } from './cookies.js';

export interface AccessPayload {
  /** The team member's id */
  sub: string;
  /** The session the token belongs to */
  sid: string;
}

export type RequestWithMember = Request & { teamMember?: TeamMember };

/**
 * Protects the dashboard's routes: a valid access token from a member who is still
 * active. The member is checked in the database, so a removed member is shut out at once.
 * Only the dashboard may call them: the store shares the site, so the cookies would
 * travel with its requests too. Browsers send `Origin` with every cross-origin request.
 */
@Injectable()
export class TeamMemberGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithMember>();
    const origin = request.headers.origin;
    if (origin && origin !== this.env.dashboardUrl) throw new ForbiddenException();

    const token: unknown = request.cookies?.[ACCESS_COOKIE];
    if (typeof token !== 'string' || !token) throw new UnauthorizedException();

    let payload: AccessPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessPayload>(token, { algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedException();
    }

    const member = await this.prisma.teamMember.findUnique({ where: { id: payload.sub } });
    if (!member || member.disabledAt) throw new UnauthorizedException();
    request.teamMember = member;
    return true;
  }
}
