import { Controller, Get, UseGuards } from '@nestjs/common';
import { TeamMemberGuard } from '../auth/team-member.guard.js';

/** The dashboard's routes live under /api/admin and need a signed-in team member. */
@Controller('admin')
@UseGuards(TeamMemberGuard)
export class AdminController {
  /** Answers only to a signed-in team member: proves the guard works. */
  @Get('ping')
  ping(): { ok: true } {
    return { ok: true };
  }
}
