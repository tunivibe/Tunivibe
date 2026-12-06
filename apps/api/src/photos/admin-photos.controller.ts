import {
  BadRequestException,
  Catch,
  Controller,
  HttpException,
  PayloadTooLargeException,
  Post,
  UnsupportedMediaTypeException,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { PhotoDto } from '@tunivibe/schemas';
import type { Response } from 'express';
import { TeamMemberGuard } from '../auth/team-member.guard.js';
import { PhotoRefused, type RefusalReason } from './image-files.js';
import { PhotosService } from './photos.service.js';

const MAX_BYTES = 15 * 1024 * 1024;

const refusals: Record<RefusalReason, () => HttpException> = {
  format: () => new UnsupportedMediaTypeException({ reason: 'format' }),
  tooLarge: () => new PayloadTooLargeException({ reason: 'tooLarge' }),
  tooSmall: () => new BadRequestException({ reason: 'tooSmall' }),
  broken: () => new BadRequestException({ reason: 'broken' }),
};

/** A file above the limit is cut off before it reaches us: answer it like our own refusals. */
@Catch(PayloadTooLargeException)
class TooLargeFilter implements ExceptionFilter {
  catch(_error: PayloadTooLargeException, host: ArgumentsHost): void {
    host.switchToHttp().getResponse<Response>().status(413).json({ reason: 'tooLarge' });
  }
}

/** Photos sent from the dashboard, one per request. */
@Controller('admin/photos')
@UseGuards(TeamMemberGuard)
export class AdminPhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Post()
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: MAX_BYTES, files: 1 } }))
  @UseFilters(TooLargeFilter)
  async receive(@UploadedFile() file: { buffer: Buffer } | undefined): Promise<PhotoDto> {
    if (!file) throw refusals.broken();
    try {
      return await this.photos.receive(file.buffer);
    } catch (error) {
      if (error instanceof PhotoRefused) throw refusals[error.reason]();
      throw error;
    }
  }
}
