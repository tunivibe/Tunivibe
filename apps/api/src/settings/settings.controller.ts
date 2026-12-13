import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { settingsSchema, type SettingsDto } from '@tunivibe/schemas';
import { TeamMemberGuard } from '../auth/team-member.guard.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { SettingsService } from './settings.service.js';

/** Réglages, from the dashboard: read and saved at once. */
@Controller('admin/settings')
@UseGuards(TeamMemberGuard)
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get(): Promise<SettingsDto> {
    return this.settings.get();
  }

  @Put()
  save(@Body(new ZodValidationPipe(settingsSchema)) input: SettingsDto): Promise<SettingsDto> {
    return this.settings.save(input);
  }
}
