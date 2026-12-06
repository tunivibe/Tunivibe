import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import type { ProductDetail, ProductList } from '@tunivibe/schemas';
import { TeamMemberGuard } from '../auth/team-member.guard.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { productListQuerySchema, ProductsService, type ProductListQuery } from './products.service.js';

/** The hoodies, managed from the dashboard (features/hoodies.md). */
@Controller('admin/products')
@UseGuards(TeamMemberGuard)
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@Query(new ZodValidationPipe(productListQuerySchema)) query: ProductListQuery): Promise<ProductList> {
    return this.products.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string): Promise<ProductDetail> {
    return this.products.get(id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.products.remove(id);
  }
}
