import { Inject, Injectable } from '@nestjs/common';
import { emailSchema } from '@tunivibe/schemas';
import { ENV, type Env } from '../config/env.js';
import { EmailService } from '../email/email.service.js';
import { welcomeEmail } from '../email/templates.js';
import type { PasswordLinkPurpose } from '../generated/prisma/enums.js';
import type { TeamMember } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { newSecret, sha256 } from '../auth/tokens.js';

const HOUR = 60 * 60 * 1000;
/** How long each kind of password link works (features/team-sign-in.md) */
const LINK_LIFETIME: Record<PasswordLinkPurpose, number> = { welcome: 7 * 24 * HOUR, reset: HOUR };

/** Adds and removes team members (server commands), and creates their password links. */
@Injectable()
export class TeamService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** The dashboard page a password link opens. */
  passwordLinkUrl(secret: string): string {
    return `${this.env.dashboardUrl}/nouveau-mot-de-passe?jeton=${secret}`;
  }

  /** Creates the account without a password and sends the welcome e-mail. */
  async add(name: string, rawEmail: string): Promise<TeamMember> {
    const email = emailSchema.parse(rawEmail);
    const cleanName = name.trim();
    if (!cleanName) throw new Error('Indique un nom (--name "Prénom Nom").');
    const existing = await this.prisma.teamMember.findUnique({ where: { email } });
    // A member who hasn't chosen a password yet gets a new welcome link instead
    if (existing && (existing.passwordHash || existing.disabledAt)) {
      throw new Error(`Un compte existe déjà pour ${email}.`);
    }

    const member = existing ?? (await this.prisma.teamMember.create({ data: { name: cleanName, email } }));
    const secret = await this.createPasswordLink(member.id, 'welcome');
    try {
      await this.email.send({ to: email, ...welcomeEmail(member.name, this.passwordLinkUrl(secret)) });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Compte créé pour ${email}, mais l'e-mail de bienvenue n'est pas parti (${reason}). Relance team:add avec la même adresse pour le renvoyer.`,
        { cause: error },
      );
    }
    return member;
  }

  /** Disables the account and ends its sessions and links; the account is kept for the record. */
  async remove(rawEmail: string): Promise<TeamMember> {
    const email = emailSchema.parse(rawEmail);
    const member = await this.prisma.teamMember.findUnique({ where: { email } });
    if (!member) throw new Error(`Aucun compte pour ${email}.`);

    const now = new Date();
    const [disabled] = await this.prisma.$transaction([
      this.prisma.teamMember.update({ where: { id: member.id }, data: { disabledAt: now } }),
      this.prisma.teamSession.updateMany({ where: { teamMemberId: member.id, revokedAt: null }, data: { revokedAt: now } }),
      this.prisma.passwordLink.updateMany({ where: { teamMemberId: member.id, usedAt: null }, data: { usedAt: now } }),
    ]);
    return disabled;
  }

  /** Creates a one-time link (earlier unused links of the member stop working) and returns its secret. */
  async createPasswordLink(teamMemberId: string, purpose: PasswordLinkPurpose): Promise<string> {
    const secret = newSecret();
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.passwordLink.updateMany({ where: { teamMemberId, usedAt: null }, data: { usedAt: now } }),
      this.prisma.passwordLink.create({
        data: {
          teamMemberId,
          tokenHash: sha256(secret),
          purpose,
          expiresAt: new Date(now.getTime() + LINK_LIFETIME[purpose]),
        },
      }),
    ]);
    return secret;
  }
}
