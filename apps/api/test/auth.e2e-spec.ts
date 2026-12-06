import { Test } from '@nestjs/testing';
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { AuthService } from '../src/auth/auth.service.js';
import { hashPassword } from '../src/auth/passwords.js';
import { sha256 } from '../src/auth/tokens.js';
import { EmailService } from '../src/email/email.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetDatabase } from './helpers/db.js';
import { EmailRecorder } from './helpers/email-recorder.js';

const PASSWORD = 'un mot de passe solide';

/** Pulls `name=value` out of a response's Set-Cookie headers. */
function cookie(res: request.Response, name: string): string | undefined {
  const headers = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  return headers.find((header) => header.startsWith(`${name}=`));
}

describe('Team sign-in (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let email: EmailRecorder;

  async function createMember(address = 'sadek@example.tn', password: string | null = PASSWORD) {
    return prisma.teamMember.create({
      data: { name: 'Sadek', email: address, passwordHash: password ? await hashPassword(password) : null },
    });
  }

  async function signedIn(address = 'sadek@example.tn') {
    const agent = request.agent(app.getHttpServer());
    await agent.post('/api/auth/sign-in').send({ email: address, password: PASSWORD }).expect(200);
    return agent;
  }

  beforeEach(async () => {
    email = new EmailRecorder();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailService)
      .useValue(email)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await resetDatabase(prisma);
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    await app.close();
  });

  describe('signing in', () => {
    it('sets both cookies and opens the dashboard routes', async () => {
      await createMember();
      const agent = request.agent(app.getHttpServer());
      const res = await agent.post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: PASSWORD }).expect(200);

      expect(res.body).toEqual({ id: expect.any(String), name: 'Sadek', email: 'sadek@example.tn' });
      expect(cookie(res, 'tv_access')).toMatch(/Path=\/api;.*HttpOnly;.*SameSite=Lax/);
      expect(cookie(res, 'tv_refresh')).toMatch(/Path=\/api\/auth;.*HttpOnly;.*SameSite=Lax/);

      expect((await agent.get('/api/auth/me').expect(200)).body.email).toBe('sadek@example.tn');
      expect((await agent.get('/api/admin/ping').expect(200)).body).toEqual({ ok: true });
    });

    it('accepts an address typed with capitals and spaces', async () => {
      await createMember();
      await request(app.getHttpServer())
        .post('/api/auth/sign-in')
        .send({ email: ' Sadek@Example.com '.replace('com', 'tn'), password: PASSWORD })
        .expect(200);
    });

    it('answers a wrong password exactly like an unknown address', async () => {
      await createMember();
      const wrong = await request(app.getHttpServer()).post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: 'mauvais mot de passe' }).expect(401);
      const unknown = await request(app.getHttpServer()).post('/api/auth/sign-in').send({ email: 'personne@example.tn', password: PASSWORD }).expect(401);
      expect(wrong.body).toEqual(unknown.body);
    });

    it('refuses a member who has not chosen a password yet', async () => {
      await createMember('nouveau@example.tn', null);
      await request(app.getHttpServer()).post('/api/auth/sign-in').send({ email: 'nouveau@example.tn', password: PASSWORD }).expect(401);
    });

    it('pauses an address for 15 minutes after 5 wrong passwords, even with the right one', async () => {
      await createMember();
      const server = app.getHttpServer();
      for (let i = 0; i < 5; i++) {
        await request(server).post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: 'mauvais mot de passe' }).expect(401);
      }
      const paused = await request(server).post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: PASSWORD }).expect(423);
      expect(paused.body.minutesLeft).toBe(15);
    });

    it('pauses an unknown address the same way, so the pause reveals nothing', async () => {
      const server = app.getHttpServer();
      for (let i = 0; i < 5; i++) {
        await request(server).post('/api/auth/sign-in').send({ email: 'personne@example.tn', password: PASSWORD }).expect(401);
      }
      await request(server).post('/api/auth/sign-in').send({ email: 'personne@example.tn', password: PASSWORD }).expect(423);
    });

    it('forgets attempts that are more than 24 hours old', async () => {
      await prisma.signInThrottle.create({ data: { emailHash: sha256('ancien@example.tn'), failures: 3 } });
      await prisma.$executeRaw`UPDATE "SignInThrottle" SET "updatedAt" = now() - interval '25 hours'`;
      await request(app.getHttpServer()).post('/api/auth/sign-in').send({ email: 'autre@example.tn', password: PASSWORD }).expect(401);
      expect(await prisma.signInThrottle.findUnique({ where: { emailHash: sha256('ancien@example.tn') } })).toBeNull();
    });

    it('counts wrong passwords sent at the same time', async () => {
      await createMember();
      const server = app.getHttpServer();
      await Promise.all(
        Array.from({ length: 5 }, () => request(server).post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: 'mauvais' })),
      );
      await request(server).post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: PASSWORD }).expect(423);
    });

    it('refuses a sign-in coming from another website', async () => {
      await createMember();
      await request(app.getHttpServer())
        .post('/api/auth/sign-in')
        .set('Origin', 'https://autre-site.example')
        .send({ email: 'sadek@example.tn', password: PASSWORD })
        .expect(403);
    });

    it('slows down an address making more than 10 auth requests a minute', async () => {
      const server = app.getHttpServer();
      for (let i = 0; i < 10; i++) {
        await request(server).post('/api/auth/password-link').send({ email: `x${i}@example.tn` }).expect(204);
      }
      await request(server).post('/api/auth/password-link').send({ email: 'x@example.tn' }).expect(429);
    });
  });

  describe('staying signed in and signing out', () => {
    it('renews the tokens and quietly refuses the replaced one within 60 seconds', async () => {
      await createMember();
      const server = app.getHttpServer();
      const signIn = await request(server).post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: PASSWORD }).expect(200);
      const first = cookie(signIn, 'tv_refresh')!.split(';')[0]!;
      const renewed = await request(server).post('/api/auth/refresh').set('Cookie', first).expect(204);
      const second = cookie(renewed, 'tv_refresh')!.split(';')[0]!;

      // A second tab sends the token that was just replaced
      await request(server).post('/api/auth/refresh').set('Cookie', first).expect(401);
      // ...and the member is still signed in with the new one
      await request(server).post('/api/auth/refresh').set('Cookie', second).expect(204);
    });

    it('renews once when the same token arrives twice at once, and keeps the member signed in', async () => {
      const member = await createMember();
      const server = app.getHttpServer();
      const signIn = await request(server).post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: PASSWORD }).expect(200);
      const first = cookie(signIn, 'tv_refresh')!.split(';')[0]!;
      const answers = await Promise.all([
        request(server).post('/api/auth/refresh').set('Cookie', first),
        request(server).post('/api/auth/refresh').set('Cookie', first),
      ]);
      expect(answers.map((answer) => answer.status).sort((a, b) => a - b)).toEqual([204, 401]);
      const winner = answers.find((answer) => answer.status === 204)!;
      const loser = answers.find((answer) => answer.status === 401)!;
      // The refused one must not wipe the cookies the other one has just set
      expect(cookie(loser, 'tv_refresh')).toBeUndefined();
      expect(cookie(loser, 'tv_access')).toBeUndefined();

      const second = cookie(winner, 'tv_refresh')!.split(';')[0]!;
      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 16 * 60_000 });
      await request(server).post('/api/auth/refresh').set('Cookie', second).expect(204);
      const sessions = await prisma.teamSession.findMany({ where: { teamMemberId: member.id } });
      expect(sessions.every((session) => session.revokedAt === null)).toBe(true);
    });

    it('lets only one of two renewals running at the same moment replace the token', async () => {
      await createMember();
      const signIn = await request(app.getHttpServer()).post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: PASSWORD }).expect(200);
      const first = decodeURIComponent(cookie(signIn, 'tv_refresh')!.split(';')[0]!.slice('tv_refresh='.length));
      const auth = app.get(AuthService);
      const results = await Promise.allSettled([auth.refresh(first), auth.refresh(first)]);
      expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    });

    it('ends every session when a replaced token comes back after 60 seconds', async () => {
      const member = await createMember();
      const server = app.getHttpServer();
      const signIn = await request(server).post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: PASSWORD }).expect(200);
      const first = cookie(signIn, 'tv_refresh')!.split(';')[0]!;
      const renewed = await request(server).post('/api/auth/refresh').set('Cookie', first).expect(204);
      const second = cookie(renewed, 'tv_refresh')!.split(';')[0]!;

      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 61_000 });
      await request(server).post('/api/auth/refresh').set('Cookie', first).expect(401);
      await request(server).post('/api/auth/refresh').set('Cookie', second).expect(401);
      const sessions = await prisma.teamSession.findMany({ where: { teamMemberId: member.id } });
      expect(sessions.every((session) => session.revokedAt !== null)).toBe(true);
    });

    it('signs out: the refresh token stops working', async () => {
      await createMember();
      const server = app.getHttpServer();
      const signIn = await request(server).post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: PASSWORD }).expect(200);
      const refresh = cookie(signIn, 'tv_refresh')!.split(';')[0]!;
      const out = await request(server).post('/api/auth/sign-out').set('Cookie', refresh).expect(204);
      expect(cookie(out, 'tv_access')).toMatch(/tv_access=;/);
      await request(server).post('/api/auth/refresh').set('Cookie', refresh).expect(401);
    });

    it('locks out a removed member at once on the dashboard routes', async () => {
      const member = await createMember();
      const agent = await signedIn();
      await prisma.teamMember.update({ where: { id: member.id }, data: { disabledAt: new Date() } });
      await agent.get('/api/admin/ping').expect(401);
      await agent.get('/api/auth/me').expect(401);
    });

    it('refuses the dashboard routes to other websites, whatever the method', async () => {
      await createMember();
      const agent = await signedIn();
      await agent.get('/api/admin/ping').set('Origin', 'http://localhost:3000').expect(403);
      await agent.get('/api/auth/me').set('Origin', 'https://autre-site.example').expect(403);
      await agent.get('/api/admin/ping').set('Origin', 'http://localhost:5173').expect(200);
    });

    it('keeps the dashboard routes closed without a token', async () => {
      await request(app.getHttpServer()).get('/api/admin/ping').expect(401);
      await request(app.getHttpServer()).get('/api/auth/me').expect(401);
    });
  });

  describe('password links', () => {
    it('answers 204 for any address and e-mails only a real, active member', async () => {
      await createMember();
      const server = app.getHttpServer();
      await request(server).post('/api/auth/password-link').send({ email: 'Sadek@example.tn' }).expect(204);
      await request(server).post('/api/auth/password-link').send({ email: 'personne@example.tn' }).expect(204);
      expect(email.sent).toHaveLength(1);
      expect(email.sent[0]!.to).toBe('sadek@example.tn');
      expect(email.sent[0]!.subject).toBe('Choisis un nouveau mot de passe TUNIVIBE');
    });

    it('still answers 204 when the e-mail cannot be sent, and logs it', async () => {
      await createMember();
      email.failNext = true;
      const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      await request(app.getHttpServer()).post('/api/auth/password-link').send({ email: 'sadek@example.tn' }).expect(204);
      expect(error).toHaveBeenCalled();
    });

    it('sets a new password once, signs in, and ends the other sessions', async () => {
      const member = await createMember();
      const elsewhere = await signedIn();
      const server = app.getHttpServer();
      await request(server).post('/api/auth/password-link').send({ email: 'sadek@example.tn' }).expect(204);
      const token = email.lastToken();

      const res = await request(server).post('/api/auth/password').send({ token, password: 'mon nouveau mot de passe' }).expect(200);
      expect(res.body.email).toBe('sadek@example.tn');
      expect(cookie(res, 'tv_access')).toBeDefined();

      await request(server).post('/api/auth/password').send({ token, password: 'encore un autre mot de passe' }).expect(410);
      await request(server).post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: 'mon nouveau mot de passe' }).expect(200);
      const sessions = await prisma.teamSession.findMany({ where: { teamMemberId: member.id, revokedAt: null } });
      expect(sessions).toHaveLength(2);
      expect(elsewhere).toBeDefined();
    });

    it('makes the previous link stop working when a new one is asked for', async () => {
      await createMember();
      const server = app.getHttpServer();
      await request(server).post('/api/auth/password-link').send({ email: 'sadek@example.tn' }).expect(204);
      const first = email.lastToken();
      await request(server).post('/api/auth/password-link').send({ email: 'sadek@example.tn' }).expect(204);
      await request(server).post('/api/auth/password').send({ token: first, password: 'mon nouveau mot de passe' }).expect(410);
    });

    it('refuses a reset link after 1 hour', async () => {
      await createMember();
      const server = app.getHttpServer();
      await request(server).post('/api/auth/password-link').send({ email: 'sadek@example.tn' }).expect(204);
      const token = email.lastToken();
      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 61 * 60_000 });
      await request(server).post('/api/auth/password').send({ token, password: 'mon nouveau mot de passe' }).expect(410);
    });

    it('lifts the pause when a new password is chosen', async () => {
      await createMember();
      const server = app.getHttpServer();
      for (let i = 0; i < 5; i++) {
        await request(server).post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: 'mauvais mot de passe' }).expect(401);
      }
      await request(server).post('/api/auth/password-link').send({ email: 'sadek@example.tn' }).expect(204);
      await request(server).post('/api/auth/password').send({ token: email.lastToken(), password: 'mon nouveau mot de passe' }).expect(200);
      await request(server).post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: 'mon nouveau mot de passe' }).expect(200);
    });

    it('refuses a password that is too short', async () => {
      await createMember();
      await request(app.getHttpServer()).post('/api/auth/password-link').send({ email: 'sadek@example.tn' }).expect(204);
      await request(app.getHttpServer()).post('/api/auth/password').send({ token: email.lastToken(), password: 'court' }).expect(400);
    });
  });
});
