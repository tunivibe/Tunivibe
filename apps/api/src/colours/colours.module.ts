import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ColoursController } from './colours.controller.js';
import { ColoursService } from './colours.service.js';

@Module({
  imports: [AuthModule],
  controllers: [ColoursController],
  providers: [ColoursService],
})
export class ColoursModule {}
