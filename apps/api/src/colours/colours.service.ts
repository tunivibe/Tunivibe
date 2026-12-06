import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { ColourDto, ColourInput, ColourRef } from '@tunivibe/schemas';
import { isForeignKeyViolation, isNotFound, isUniqueViolation } from '../common/prisma-errors.js';
import { searchable } from '../common/text.js';
import type { Colour } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export function toColourRef({ id, nameFr, nameEn, hex }: Colour): ColourRef {
  return { id, nameFr, nameEn, hex };
}

const withUse = { _count: { select: { products: true } } } as const;

/** The colours shared by all hoodies (features/hoodies.md). */
@Injectable()
export class ColoursService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<ColourDto[]> {
    const colours = await this.prisma.colour.findMany({ include: withUse, orderBy: { nameKey: 'asc' } });
    return colours.map((colour) => ({ ...toColourRef(colour), usedBy: colour._count.products }));
  }

  async add(input: ColourInput): Promise<ColourDto> {
    const colour = await this.prisma.colour
      .create({ data: { ...input, nameKey: searchable(input.nameFr) } })
      .catch((error: unknown) => this.explain(error));
    return { ...toColourRef(colour), usedBy: 0 };
  }

  async correct(id: string, input: ColourInput): Promise<ColourDto> {
    const colour = await this.prisma.colour
      .update({ where: { id }, data: { ...input, nameKey: searchable(input.nameFr) }, include: withUse })
      .catch((error: unknown) => this.explain(error));
    return { ...toColourRef(colour), usedBy: colour._count.products };
  }

  async remove(id: string): Promise<void> {
    try {
      await this.prisma.colour.delete({ where: { id } });
    } catch (error) {
      if (!isForeignKeyViolation(error)) this.explain(error);
      const usedBy = await this.prisma.productColour.count({ where: { colourId: id } });
      throw new ConflictException({ reason: 'used', usedBy });
    }
  }

  private explain(error: unknown): never {
    if (isUniqueViolation(error)) throw new ConflictException({ reason: 'taken' });
    if (isNotFound(error)) throw new NotFoundException();
    throw error;
  }
}
