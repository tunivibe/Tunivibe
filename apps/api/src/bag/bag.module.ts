import { Module } from '@nestjs/common';
import { PhotosModule } from '../photos/photos.module.js';
import { BagController } from './bag.controller.js';
import { BagService } from './bag.service.js';

/** The customer's bag and its holds (features/bag.md). */
@Module({
  imports: [PhotosModule],
  controllers: [BagController],
  providers: [BagService],
  exports: [BagService],
})
export class BagModule {}
