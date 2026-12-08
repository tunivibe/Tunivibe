import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ProductsModule } from '../products/products.module.js';
import { DropsController } from './drops.controller.js';
import { DropsService } from './drops.service.js';
import { SaveDrop } from './save-drop.js';

@Module({
  imports: [AuthModule, ProductsModule],
  controllers: [DropsController],
  providers: [DropsService, SaveDrop],
})
export class DropsModule {}
