import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { createDropSchema, updateDropSchema, type CreateDropInput, type DropDetail, type DropListItem, type UpdateDropInput } from '@tunivibe/schemas';
import { TeamMemberGuard } from '../auth/team-member.guard.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { DropsService } from './drops.service.js';
import { SaveDrop } from './save-drop.js';

/** The drops, managed from the dashboard (features/drops.md). */
@Controller('admin/drops')
@UseGuards(TeamMemberGuard)
export class DropsController {
  constructor(
    private readonly drops: DropsService,
    private readonly saving: SaveDrop,
  ) {}

  @Get()
  list(): Promise<DropListItem[]> {
    return this.drops.list();
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string): Promise<DropDetail> {
    return this.drops.get(id);
  }

  @Post()
  create(@Body(new ZodValidationPipe(createDropSchema)) input: CreateDropInput): Promise<DropDetail> {
    return this.saving.create(input);
  }

  @Put(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(updateDropSchema)) input: UpdateDropInput): Promise<DropDetail> {
    return this.saving.update(id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.drops.remove(id);
  }
}
