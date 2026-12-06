import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import {
  createProductSchema,
  updateProductSchema,
  type CreateProductInput,
  type ProductDetail,
  type ProductList,
  type UpdateProductInput,
} from '@tunivibe/schemas';
import { TeamMemberGuard } from '../auth/team-member.guard.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { productListQuerySchema, ProductsService, type ProductListQuery } from './products.service.js';
import { SaveProduct } from './save-product.js';

/** The hoodies, managed from the dashboard (features/hoodies.md). */
@Controller('admin/products')
@UseGuards(TeamMemberGuard)
export class ProductsController {
  constructor(
    private readonly products: ProductsService,
    private readonly saving: SaveProduct,
  ) {}

  @Get()
  list(@Query(new ZodValidationPipe(productListQuerySchema)) query: ProductListQuery): Promise<ProductList> {
    return this.products.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string): Promise<ProductDetail> {
    return this.products.get(id);
  }

  @Post()
  create(@Body(new ZodValidationPipe(createProductSchema)) input: CreateProductInput): Promise<ProductDetail> {
    return this.saving.create(input);
  }

  @Put(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateProductSchema)) input: UpdateProductInput,
  ): Promise<ProductDetail> {
    return this.saving.update(id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.products.remove(id);
  }
}
