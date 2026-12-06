import { GoneException, HttpException, HttpStatus, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { resetEmail } from '../email/templates.js';
import { EmailService } from '../email/email.service.js';
import type { TeamMember } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TeamService } from '../team/team.service.js';
import { REFRESH_TTL_MS, type AuthTokens } from './cookies.js';
import { hashPassword, verifyPassword } from './passwords.js';
import { formatRefreshToken, newSecret, parseRefreshToken, safeEqual, sha256 } from './tokens.js';

/** 5 wrong passwords in a row pause the address for 15 minutes. */
const MAX_FAILURES = 5;
const PAUSE_MS = 15 * 60 * 1000;
/** Attempts older than 24 hours are forgotten. */
const THROTTLE_MEMORY_MS = 24 * 60 * 60 * 1000;
/** A refresh token that was just replaced is quietly refused for 60 seconds (two tabs at once). */
const REPLACED_TOKEN_GRACE_MS = 60 * 1000;

/** Compared against when the address is unknown, so both answers take the same time. */
const UNKNOWN_MEMBER_HASH = hashPassword('a password nobody will ever type');

export interface PublicMember {
  id: string;
  name: string;
  email: string;
}

export function toPublicMember(member: TeamMember): PublicMember {
  return { id: member.id, name: member.name, email: member.email };
}

export class PausedException extends HttpException {
  constructor(minutesLeft: number) {
    super({ statusCode: HttpStatus.LOCKED, message: 'Too many attempts', minutesLeft }, HttpStatus.LOCKED);
  }
}

const invalidCredentials = () => new UnauthorizedException('Invalid e-mail or password');

/**
 * The refresh token was replaced a moment ago (another tab, or a lost reply): refused
 * quietly, and the browser keeps the cookies the other request has just set.
 */
export class ReplacedTokenException extends UnauthorizedException {}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly email: EmailService,
    private readonly team: TeamService,
  ) {}

  async signIn(email: string, password: string, userAgent?: string): Promise<{ member: TeamMember; tokens: AuthTokens }> {
    const now = new Date();
    const emailHash = sha256(email);
    await this.prisma.signInThrottle.deleteMany({ where: { updatedAt: { lt: new Date(now.getTime() - THROTTLE_MEMORY_MS) } } });

    const throttle = await this.prisma.signInThrottle.findUnique({ where: { emailHash } });
    if (throttle?.lockedUntil && throttle.lockedUntil > now) {
      throw new PausedException(Math.ceil((throttle.lockedUntil.getTime() - now.getTime()) / 60_000));
    }

    const member = await this.prisma.teamMember.findUnique({ where: { email } });
    const stored = member?.passwordHash ?? (await UNKNOWN_MEMBER_HASH);
    const passwordMatches = await verifyPassword(password, stored);
    if (!member || member.disabledAt || !member.passwordHash || !passwordMatches) {
      await this.recordFailure(emailHash, now);
      throw invalidCredentials();
    }

    await this.prisma.signInThrottle.deleteMany({ where: { emailHash } });
    return { member, tokens: await this.openSession(member.id, userAgent) };
  }

  /** Counts in the database itself, so wrong passwords sent at the same time all count. */
  private async recordFailure(emailHash: string, now: Date): Promise<void> {
    const { failures } = await this.prisma.signInThrottle.upsert({
      where: { emailHash },
      create: { emailHash, failures: 1 },
      update: { failures: { increment: 1 } },
    });
    if (failures >= MAX_FAILURES) {
      await this.prisma.signInThrottle.update({
        where: { emailHash },
        data: { failures: 0, lockedUntil: new Date(now.getTime() + PAUSE_MS) },
      });
    }
  }

  private async openSession(teamMemberId: string, userAgent?: string): Promise<AuthTokens> {
    const secret = newSecret();
    const session = await this.prisma.teamSession.create({
      data: {
        teamMemberId,
        refreshTokenHash: sha256(secret),
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
        userAgent: userAgent?.slice(0, 500),
      },
    });
    return {
      access: await this.jwt.signAsync({ sub: teamMemberId, sid: session.id }),
      refresh: formatRefreshToken(session.id, secret),
    };
  }

  /** Replaces the refresh token (rotation). A replayed old token ends every session of the member. */
  async refresh(token: string | undefined): Promise<AuthTokens> {
    const parsed = token ? parseRefreshToken(token) : null;
    if (!parsed) throw new UnauthorizedException();
    const session = await this.prisma.teamSession.findUnique({
      where: { id: parsed.sessionId },
      include: { teamMember: true },
    });
    const now = new Date();
    if (!session || session.revokedAt || session.expiresAt <= now || session.teamMember.disabledAt) {
      throw new UnauthorizedException();
    }

    const hash = sha256(parsed.secret);
    if (safeEqual(hash, session.refreshTokenHash)) {
      const secret = newSecret();
      // Only if the token is still the current one: of two renewals at the same moment, one wins
      const { count } = await this.prisma.teamSession.updateMany({
        where: { id: session.id, refreshTokenHash: session.refreshTokenHash, revokedAt: null },
        data: {
          previousTokenHash: session.refreshTokenHash,
          refreshTokenHash: sha256(secret),
          rotatedAt: now,
          lastUsedAt: now,
          expiresAt: new Date(now.getTime() + REFRESH_TTL_MS),
        },
      });
      if (count === 0) throw new ReplacedTokenException();
      return {
        access: await this.jwt.signAsync({ sub: session.teamMemberId, sid: session.id }),
        refresh: formatRefreshToken(session.id, secret),
      };
    }

    const justReplaced =
      session.previousTokenHash !== null &&
      safeEqual(hash, session.previousTokenHash) &&
      session.rotatedAt !== null &&
      now.getTime() - session.rotatedAt.getTime() <= REPLACED_TOKEN_GRACE_MS;
    if (justReplaced) throw new ReplacedTokenException();
    this.logger.warn(`A replaced refresh token came back: ending every session of member ${session.teamMemberId}`);
    await this.endAllSessions(session.teamMemberId, now);
    throw new UnauthorizedException();
  }

  /** Ends this device's session; the cookies are cleared by the controller. */
  async signOut(token: string | undefined): Promise<void> {
    const parsed = token ? parseRefreshToken(token) : null;
    if (!parsed) return;
    const session = await this.prisma.teamSession.findUnique({ where: { id: parsed.sessionId } });
    if (!session) return;
    const hash = sha256(parsed.secret);
    const owns = safeEqual(hash, session.refreshTokenHash) || (session.previousTokenHash !== null && safeEqual(hash, session.previousTokenHash));
    if (owns && !session.revokedAt) {
      await this.prisma.teamSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
    }
  }

  /** Always succeeds from the outside: the answer never says whether the address has an account. */
  async requestPasswordLink(email: string): Promise<void> {
    const member = await this.prisma.teamMember.findUnique({ where: { email } });
    if (!member || member.disabledAt) return;
    try {
      const secret = await this.team.createPasswordLink(member.id, 'reset');
      await this.email.send({ to: member.email, ...resetEmail(this.team.passwordLinkUrl(secret)) });
    } catch (error) {
      this.logger.error(`Could not send the password link to member ${member.id}`, error instanceof Error ? error.stack : String(error));
    }
  }

  /** Sets the password from a link, lifts any pause, ends the other sessions and signs in here. */
  async setPassword(token: string, password: string, userAgent?: string): Promise<{ member: TeamMember; tokens: AuthTokens }> {
    const link = await this.prisma.passwordLink.findUnique({
      where: { tokenHash: sha256(token) },
      include: { teamMember: true },
    });
    const now = new Date();
    if (!link || link.usedAt || link.expiresAt <= now || link.teamMember.disabledAt) {
      throw new GoneException('This link has expired or was already used');
    }

    const member = link.teamMember;
    const [updated] = await this.prisma.$transaction([
      this.prisma.teamMember.update({ where: { id: member.id }, data: { passwordHash: await hashPassword(password) } }),
      this.prisma.passwordLink.update({ where: { id: link.id }, data: { usedAt: now } }),
      this.prisma.teamSession.updateMany({ where: { teamMemberId: member.id, revokedAt: null }, data: { revokedAt: now } }),
      this.prisma.signInThrottle.deleteMany({ where: { emailHash: sha256(member.email) } }),
    ]);
    return { member: updated, tokens: await this.openSession(member.id, userAgent) };
  }

  private async endAllSessions(teamMemberId: string, now: Date): Promise<void> {
    await this.prisma.teamSession.updateMany({ where: { teamMemberId, revokedAt: null }, data: { revokedAt: now } });
  }
}
