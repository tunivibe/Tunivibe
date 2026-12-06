import { Controller, Get, Inject, NotFoundException, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ENV, type Env } from '../config/env.js';

const SERVED = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}-(?:480|960|1600)\.webp$/;

/** The photo files, for the store and the dashboard. A file never changes, so browsers keep it for a year. */
@Controller('photos')
export class PhotosController {
  constructor(@Inject(ENV) private readonly env: Env) {}

  @Get(':file')
  async file(@Param('file') file: string, @Res() res: Response): Promise<void> {
    if (!SERVED.test(file)) throw new NotFoundException();
    await new Promise<void>((resolve, reject) => {
      res.sendFile(file, { root: this.env.photosDir, maxAge: '365d', immutable: true }, (error) => {
        // A visitor who leaves in the middle isn't an error
        if (!error || res.headersSent) resolve();
        else reject(new NotFoundException());
      });
    });
  }
}
