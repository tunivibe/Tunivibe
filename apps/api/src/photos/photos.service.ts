import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import type { PhotoDto } from '@tunivibe/schemas';
import { ENV, type Env } from '../config/env.js';
import type { Photo } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { removeImageFiles, writeImageFiles } from './image-files.js';

/** A photo sent but never saved with a hoodie is forgotten after a day. */
const UNSAVED_MS = 24 * 60 * 60 * 1000;

/** The photos of the hoodies: a row in the database, and files in PHOTOS_DIR (D-018). */
@Injectable()
export class PhotosService implements OnModuleInit {
  private readonly logger = new Logger(PhotosService.name);
  /** Photos are prepared one at a time: several large ones at once would fill the server's memory */
  private turn: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    await mkdir(this.env.photosDir, { recursive: true });
  }

  /** Prepares and keeps a photo. It belongs to no hoodie until one is saved with it. */
  async receive(file: Buffer): Promise<PhotoDto> {
    await this.removeUnsaved();
    const id = randomUUID();
    const prepared = this.turn.then(() => writeImageFiles(this.env.photosDir, id, file));
    this.turn = prepared.catch(() => undefined);
    const size = await prepared;
    try {
      return this.toDto(await this.prisma.photo.create({ data: { id, ...size } }));
    } catch (error) {
      await this.removeFiles([id]);
      throw error;
    }
  }

  toDto({ id, width, height }: Photo): PhotoDto {
    const address = (size: number) => `${this.env.apiPublicUrl}/api/photos/${id}-${size}.webp`;
    return { id, width, height, urls: { small: address(480), medium: address(960), large: address(1600) } };
  }

  /** Files are removed after the database change, so a failure here only leaves unused files behind. */
  async removeFiles(ids: string[]): Promise<void> {
    try {
      await removeImageFiles(this.env.photosDir, ids);
    } catch (error) {
      this.logger.error(`Could not remove the files of photos ${ids.join(', ')}`, error instanceof Error ? error.stack : String(error));
    }
  }

  async removeUnsaved(now = new Date()): Promise<void> {
    const before = new Date(now.getTime() - UNSAVED_MS);
    // In one step, so a photo being saved with a hoodie at this moment is never lost
    const removed = await this.prisma.$queryRaw<{ id: string }[]>`
      DELETE FROM "Photo" WHERE "productColourId" IS NULL AND "createdAt" < ${before} RETURNING "id"`;
    await this.removeFiles(removed.map((photo) => photo.id));
  }
}
