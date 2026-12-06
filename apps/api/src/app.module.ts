import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EnvModule } from './config/env.module.js';
import { readEnv } from './config/env.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { HealthModule } from './health/health.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Refuses to start when a required setting is missing (AUTH_JWT_SECRET...)
      validate: (raw: Record<string, string | undefined>) => {
        readEnv(raw);
        return raw;
      },
    }),
    EnvModule,
    PrismaModule,
    HealthModule,
  ],
})
export class AppModule {}
