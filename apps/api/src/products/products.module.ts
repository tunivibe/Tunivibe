import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PhotosModule } from '../photos/photos.module.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';
import { SaveProduct } from './save-product.js';

@Module({
  imports: [AuthModule, PhotosModule],
  controllers: [ProductsController],
  providers: [ProductsService, SaveProduct],
  exports: [ProductsService],
})
export class ProductsModule {}
