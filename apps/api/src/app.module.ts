import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EnvModule } from './config/env.module.js';
import { readEnv } from './config/env.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { HealthModule } from './health/health.module.js';
import { AuthModule } from './auth/auth.module.js';
import { AdminModule } from './admin/admin.module.js';
import { ColoursModule } from './colours/colours.module.js';
import { DropsModule } from './drops/drops.module.js';
import { PhotosModule } from './photos/photos.module.js';
import { ProductsModule } from './products/products.module.js';
import { StoreModule } from './store/store.module.js';
import { BagModule } from './bag/bag.module.js';
import { SettingsModule } from './settings/settings.module.js';
import { OrdersModule } from './orders/orders.module.js';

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
    AuthModule,
    AdminModule,
    ColoursModule,
    PhotosModule,
    ProductsModule,
    DropsModule,
    StoreModule,
    BagModule,
    SettingsModule,
    OrdersModule,
  ],
})
export class AppModule {}
