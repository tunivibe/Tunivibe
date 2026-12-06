import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  passwordLinkRequestSchema,
  setPasswordSchema,
  signInSchema,
  type PasswordLinkRequest,
  type SetPasswordInput,
  type SignInInput,
} from '@tunivibe/schemas';
import type { Request, Response } from 'express';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { ENV, type Env } from '../config/env.js';
import { AuthService, ReplacedTokenException, toPublicMember, type PublicMember } from './auth.service.js';
import { clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from './cookies.js';
import { SameOriginGuard } from './same-origin.guard.js';
import { TeamMemberGuard, type RequestWithMember } from './team-member.guard.js';

/** Team sign-in (features/team-sign-in.md): at most 10 requests a minute per address. */
@Controller('auth')
@UseGuards(ThrottlerGuard, SameOriginGuard)
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Post('sign-in')
  @HttpCode(200)
  async signIn(
    @Body(new ZodValidationPipe(signInSchema)) body: SignInInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PublicMember> {
    const { member, tokens } = await this.auth.signIn(body.email, body.password, req.headers['user-agent']);
    setAuthCookies(res, tokens, this.env.cookieSecure);
    return toPublicMember(member);
  }

  @Post('refresh')
  @HttpCode(204)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    try {
      setAuthCookies(res, await this.auth.refresh(req.cookies?.[REFRESH_COOKIE]), this.env.cookieSecure);
    } catch (error) {
      // A token replaced a moment ago: the newer cookies, set by the other request, must stay
      if (!(error instanceof ReplacedTokenException)) clearAuthCookies(res, this.env.cookieSecure);
      throw error;
    }
  }

  @Post('sign-out')
  @HttpCode(204)
  async signOut(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.signOut(req.cookies?.[REFRESH_COOKIE]);
    clearAuthCookies(res, this.env.cookieSecure);
  }

  @Get('me')
  @UseGuards(TeamMemberGuard)
  me(@Req() req: RequestWithMember): PublicMember {
    return toPublicMember(req.teamMember!);
  }

  @Post('password-link')
  @HttpCode(204)
  async passwordLink(@Body(new ZodValidationPipe(passwordLinkRequestSchema)) body: PasswordLinkRequest): Promise<void> {
    await this.auth.requestPasswordLink(body.email);
  }

  @Post('password')
  @HttpCode(200)
  async password(
    @Body(new ZodValidationPipe(setPasswordSchema)) body: SetPasswordInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PublicMember> {
    const { member, tokens } = await this.auth.setPassword(body.token, body.password, req.headers['user-agent']);
    setAuthCookies(res, tokens, this.env.cookieSecure);
    return toPublicMember(member);
  }
}
