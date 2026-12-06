import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { colourInputSchema, type ColourDto, type ColourInput } from '@tunivibe/schemas';
import { TeamMemberGuard } from '../auth/team-member.guard.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { ColoursService } from './colours.service.js';

/** The colours shared by all hoodies, managed from the dashboard. */
@Controller('admin/colours')
@UseGuards(TeamMemberGuard)
export class ColoursController {
  constructor(private readonly colours: ColoursService) {}

  @Get()
  list(): Promise<ColourDto[]> {
    return this.colours.list();
  }

  @Post()
  add(@Body(new ZodValidationPipe(colourInputSchema)) input: ColourInput): Promise<ColourDto> {
    return this.colours.add(input);
  }

  @Put(':id')
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(colourInputSchema)) input: ColourInput,
  ): Promise<ColourDto> {
    return this.colours.correct(id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.colours.remove(id);
  }
}
