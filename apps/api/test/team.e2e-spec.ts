import { Test } from '@nestjs/testing';
import type { INestApplicationContext } from '@nestjs/common';
import { AppModule } from '../src/app.module.js';
import { EmailService } from '../src/email/email.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { TeamModule } from '../src/team/team.module.js';
import { TeamService } from '../src/team/team.service.js';
import { resetDatabase } from './helpers/db.js';
import { EmailRecorder } from './helpers/email-recorder.js';

describe('Team members (e2e)', () => {
  let context: INestApplicationContext;
  let team: TeamService;
  let prisma: PrismaService;
  let email: EmailRecorder;

  beforeEach(async () => {
    email = new EmailRecorder();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule, TeamModule] })
      .overrideProvider(EmailService)
      .useValue(email)
      .compile();
    context = await moduleRef.init();
    team = context.get(TeamService);
    prisma = context.get(PrismaService);
    await resetDatabase(prisma);
  });

  afterEach(async () => {
    await context.close();
  });

  it('adds a member without a password and sends a welcome link valid 7 days', async () => {
    const before = Date.now();
    const member = await team.add('Sadek', ' Sadek@Example.TN ');
    expect(member.email).toBe('sadek@example.tn');
    expect(member.passwordHash).toBeNull();

    const links = await prisma.passwordLink.findMany({ where: { teamMemberId: member.id } });
    expect(links).toHaveLength(1);
    expect(links[0]!.purpose).toBe('welcome');
    const days = (links[0]!.expiresAt.getTime() - before) / 86_400_000;
    expect(days).toBeGreaterThan(6.99);
    expect(days).toBeLessThan(7.01);

    expect(email.sent).toHaveLength(1);
    expect(email.sent[0]!.to).toBe('sadek@example.tn');
    expect(email.sent[0]!.text).toContain('http://localhost:5173/nouveau-mot-de-passe?jeton=');
  });

  it('refuses an address already used by a member with a password, whatever its case', async () => {
    const member = await team.add('Sadek', 'sadek@example.tn');
    await prisma.teamMember.update({ where: { id: member.id }, data: { passwordHash: 'scrypt$x' } });
    await expect(team.add('Autre', 'SADEK@example.tn')).rejects.toThrow(/existe déjà/);
  });

  it('refuses the address of a removed member', async () => {
    await team.add('Sadek', 'sadek@example.tn');
    await team.remove('sadek@example.tn');
    await expect(team.add('Sadek', 'sadek@example.tn')).rejects.toThrow(/existe déjà/);
  });

  it('keeps the account when the welcome e-mail fails, and says how to send it again', async () => {
    email.failNext = true;
    await expect(team.add('Sadek', 'sadek@example.tn')).rejects.toThrow(
      /Compte créé pour sadek@example\.tn, mais l'e-mail de bienvenue n'est pas parti \(Brevo is down\)\. Relance team:add/,
    );
    expect(await prisma.teamMember.count({ where: { email: 'sadek@example.tn' } })).toBe(1);
  });

  it('sends a new welcome link when the member has not chosen a password yet', async () => {
    const member = await team.add('Sadek', 'sadek@example.tn');
    const again = await team.add('Sadek', 'SADEK@example.tn');
    expect(again.id).toBe(member.id);
    expect(email.sent).toHaveLength(2);
    const links = await prisma.passwordLink.findMany({ where: { teamMemberId: member.id }, orderBy: { createdAt: 'asc' } });
    expect(links.map((link) => [link.purpose, link.usedAt === null])).toEqual([
      ['welcome', false],
      ['welcome', true],
    ]);
  });

  it('removes a member: disabled, and every session ended', async () => {
    const member = await team.add('Sadek', 'sadek@example.tn');
    await prisma.teamSession.create({
      data: { teamMemberId: member.id, refreshTokenHash: 'h1', expiresAt: new Date(Date.now() + 86_400_000) },
    });
    await team.remove('sadek@example.tn');
    const after = await prisma.teamMember.findUniqueOrThrow({ where: { id: member.id }, include: { sessions: true } });
    expect(after.disabledAt).not.toBeNull();
    expect(after.sessions.every((session) => session.revokedAt !== null)).toBe(true);
  });

  it('makes earlier links unusable when a new one is created', async () => {
    const member = await team.add('Sadek', 'sadek@example.tn');
    await team.createPasswordLink(member.id, 'reset');
    const links = await prisma.passwordLink.findMany({ where: { teamMemberId: member.id }, orderBy: { createdAt: 'asc' } });
    expect(links).toHaveLength(2);
    expect(links[0]!.usedAt).not.toBeNull();
    expect(links[1]!.usedAt).toBeNull();
  });
});
