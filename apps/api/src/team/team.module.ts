import { Module } from '@nestjs/common';
import { EmailModule } from '../email/email.module.js';
import { TeamService } from './team.service.js';

@Module({
  imports: [EmailModule],
  providers: [TeamService],
  exports: [TeamService],
})
export class TeamModule {}
