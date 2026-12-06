/**
 * Server commands to add and remove team members (features/team-sign-in.md):
 *   pnpm --filter @tunivibe/api team:add --name "Prénom Nom" --email adresse@exemple.com
 *   pnpm --filter @tunivibe/api team:remove --email adresse@exemple.com
 */
import { NestFactory } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EnvModule } from '../config/env.module.js';
import { readEnv } from '../config/env.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { TeamModule } from '../team/team.module.js';
import { TeamService } from '../team/team.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (raw: Record<string, string | undefined>) => {
        readEnv(raw);
        return raw;
      },
    }),
    EnvModule,
    PrismaModule,
    TeamModule,
  ],
})
class TeamCliModule {}

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  const email = option(args, 'email');
  if ((command !== 'add' && command !== 'remove') || !email) {
    throw new Error('Usage : team:add --name "Prénom Nom" --email adresse@exemple.com, ou team:remove --email adresse@exemple.com');
  }

  const app = await NestFactory.createApplicationContext(TeamCliModule, { logger: ['error', 'warn', 'log'] });
  try {
    const team = app.get(TeamService);
    if (command === 'add') {
      const member = await team.add(option(args, 'name') ?? '', email);
      console.log(`Lien de bienvenue envoyé à ${member.name} (${member.email}) : il fonctionne pendant 7 jours.`);
    } else {
      const member = await team.remove(email);
      console.log(`Accès retiré pour ${member.name} (${member.email}).`);
    }
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
