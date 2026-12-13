import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import type { Governorate, OrderEmail } from '@tunivibe/schemas';
import { ENV, type Env } from '../config/env.js';
import { EmailService } from '../email/email.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { orderEmail, type OrderForEmail } from './order-emails.js';

/**
 * Sends an order's e-mails (features/orders.md, "The e-mails"). A failure never undoes the step:
 * it is written to the order's history, where the team can send the e-mail again.
 */
@Injectable()
export class OrderMailer implements OnModuleDestroy {
  private readonly logger = new Logger(OrderMailer.name);
  /** E-mails sent after the answer, still going out */
  private readonly pending = new Set<Promise<void>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly settings: SettingsService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /**
   * Sends the order's e-mails one after the other once the answer has gone: a slow e-mail service
   * never keeps the customer waiting (features/orders.md, "The e-mails").
   */
  later(orderId: string, kinds: OrderEmail[]): void {
    const sending = (async () => {
      for (const kind of kinds) await this.send(orderId, kind);
    })();
    this.pending.add(sending);
    void sending.finally(() => this.pending.delete(sending));
  }

  /** When every e-mail sent later has gone out or failed. */
  async settled(): Promise<void> {
    while (this.pending.size) await Promise.allSettled(this.pending);
  }

  /** The API stops only once its e-mails are out, before the database closes. */
  async onModuleDestroy(): Promise<void> {
    await this.settled();
  }

  /** Sends one e-mail of the order; true when it went out. Never throws. */
  async send(orderId: string, kind: OrderEmail, by?: string): Promise<boolean> {
    let sent = false;
    try {
      const order = await this.prisma.order.findUniqueOrThrow({
        where: { id: orderId },
        include: { lines: { orderBy: { id: 'asc' } }, deliveryCompany: true },
      });
      const contact = await this.settings.contact();
      const forEmail: OrderForEmail = {
        ...order,
        locale: order.locale === 'en' ? 'en' : 'fr',
        governorate: order.governorate as Governorate,
        deliveryCompany: order.deliveryCompany ? { name: order.deliveryCompany.name, trackingUrl: order.deliveryCompany.trackingUrl } : null,
      };
      const content = orderEmail(kind, forEmail, contact, this.env.dashboardUrl);
      const recipients =
        kind === 'team'
          ? (await this.prisma.teamMember.findMany({ where: { disabledAt: null, passwordHash: { not: null } }, select: { email: true } })).map((member) => member.email)
          : [order.email];
      const replyTo = kind === 'team' ? undefined : (contact.email ?? undefined);
      for (const to of recipients) await this.email.send({ to, ...content, ...(replyTo ? { replyTo } : {}) });
      sent = true;
    } catch (error) {
      this.logger.error(`The ${kind} e-mail of order ${orderId} wasn't sent: ${(error as Error).message}`);
    }
    await this.prisma.orderEvent
      .create({ data: { orderId, type: sent ? 'emailSent' : 'emailFailed', teamMemberId: by ?? null, detail: { email: kind } } })
      .catch((error: Error) => this.logger.error(`The e-mail of order ${orderId} couldn't be noted: ${error.message}`));
    return sent;
  }
}
