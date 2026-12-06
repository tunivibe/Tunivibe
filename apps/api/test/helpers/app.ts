import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { hashPassword } from '../../src/auth/passwords.js';
import { EmailService } from '../../src/email/email.service.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { resetDatabase } from './db.js';
import { EmailRecorder } from './email-recorder.js';

const PASSWORD = 'un mot de passe solide';

export interface TestApp {
  app: INestApplication<App>;
  prisma: PrismaService;
  /** Sends requests as a signed-in team member */
  agent: ReturnType<typeof request.agent>;
  /** Sends requests without signing in */
  anonymous: ReturnType<typeof request>;
}

/** The whole API on an empty test database, with a team member signed in. */
export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(EmailService)
    .useValue(new EmailRecorder())
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();
  const prisma = app.get(PrismaService);
  await resetDatabase(prisma);

  await prisma.teamMember.create({
    data: { name: 'Sadek', email: 'sadek@example.tn', passwordHash: await hashPassword(PASSWORD) },
  });
  const agent = request.agent(app.getHttpServer());
  await agent.post('/api/auth/sign-in').send({ email: 'sadek@example.tn', password: PASSWORD }).expect(200);
  return { app, prisma, agent, anonymous: request(app.getHttpServer()) };
}
