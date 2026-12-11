import { Module } from '@nestjs/common';
import { PhotosModule } from '../photos/photos.module.js';
import { StoreController } from './store.controller.js';
import { StoreService } from './store.service.js';

/** What the web store reads: public and read only (features/home.md). */
@Module({
  imports: [PhotosModule],
  controllers: [StoreController],
  providers: [StoreService],
})
export class StoreModule {}
