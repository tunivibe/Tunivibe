/**
 * Fills a local database with a demo catalogue, to try the store and the dashboard:
 *   pnpm db:seed                         when the database has no hoodie and no drop yet
 *   pnpm db:seed --reset                 deletes the hoodies, drops and photos first (never the team)
 *   pnpm db:seed --photos <folder>       uses your own photos (JPEG, PNG or WebP, at least 800 px wide)
 *   pnpm db:seed --release-in 5          Drop 002 comes out in 5 minutes (in 3 days otherwise)
 * It refuses any database that isn't on this computer.
 */
import { resolve } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { EnvModule } from '../config/env.module.js';
import { ENV, readEnv, type Env } from '../config/env.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { catalogueSize, clearCatalogue, isLocalDatabase, readPhotoFolder, seedDemo } from '../seed/demo.js';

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
  ],
})
class SeedCliModule {}

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (!isLocalDatabase(process.env.DATABASE_URL)) {
    throw new Error("Refusé : DATABASE_URL ne pointe pas vers une base sur cet ordinateur (localhost). Le catalogue de démo n'est que pour une base locale.");
  }
  const releaseIn = option(args, 'release-in');
  if (releaseIn !== undefined && !/^\d{1,6}$/.test(releaseIn)) throw new Error('--release-in attend un nombre de minutes, par exemple --release-in 5.');
  const folder = option(args, 'photos');
  const photos = folder ? await readPhotoFolder(resolve(folder)) : [];

  const app = await NestFactory.createApplicationContext(SeedCliModule, { logger: ['error', 'warn'] });
  try {
    const prisma = app.get(PrismaService);
    const { photosDir } = app.get<Env>(ENV);
    const size = await catalogueSize(prisma);
    if (size.hoodies > 0 || size.drops > 0) {
      if (!args.includes('--reset')) {
        throw new Error(
          `La base contient déjà ${size.hoodies} hoodies et ${size.drops} drops. Relance avec --reset pour les supprimer, avec leurs photos, et les remplacer par la démo (l'équipe et les couleurs sont gardées).`,
        );
      }
      await clearCatalogue(prisma, photosDir);
      console.log(`Supprimés : ${size.hoodies} hoodies, ${size.drops} drops et leurs photos.`);
    }
    const summary = await seedDemo(prisma, { photosDir, photos, releaseInMinutes: releaseIn === undefined ? undefined : Number(releaseIn) });
    console.log(`Ajoutés : ${summary.hoodies} hoodies, ${summary.drops} drops, ${summary.colours} couleurs et ${summary.photos} photos (${photosDir}).`);
    console.log(`Le Drop 002 sort le ${summary.nextRelease.toLocaleString('fr-FR', { timeZone: 'Africa/Tunis' })} (heure de Tunis).`);
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
