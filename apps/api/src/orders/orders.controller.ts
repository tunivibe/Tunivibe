import { Body, Controller, Get, Header, HttpCode, Param, Post, Put, Query, Res, UseGuards } from '@nestjs/common';
import {
  correctOrderSchema,
  noteSchema,
  orderListQuerySchema,
  orderMoveSchema,
  shipSchema,
  tunisParts,
  type OrderDetail,
  type OrderList,
  type OrderMove,
  type OrderSlip,
  type OrderStatus,
  type ShipInput,
} from '@tunivibe/schemas';
import type { Response } from 'express';
import { z } from 'zod';
import { SignedInMember } from '../auth/signed-in-member.decorator.js';
import { TeamMemberGuard } from '../auth/team-member.guard.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { OrdersService } from './orders.service.js';

type ListQuery = z.output<typeof orderListQuerySchema>;
type Correction = z.output<typeof correctOrderSchema>;
const slipsQuerySchema = z.object({ numbers: z.string().trim().min(1) });

/** The team's orders, from the dashboard (features/orders.md, "The team: Commandes"). */
@Controller('admin/orders')
@UseGuards(TeamMemberGuard)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list(@Query(new ZodValidationPipe(orderListQuerySchema)) query: ListQuery): Promise<OrderList> {
    return this.orders.list(query, new Date());
  }

  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async export(@Query(new ZodValidationPipe(orderListQuerySchema)) query: ListQuery, @Res({ passthrough: true }) res: Response): Promise<string> {
    const now = new Date();
    res.setHeader('Content-Disposition', `attachment; filename="commandes-${tunisParts(now.toISOString()).day}.csv"`);
    return this.orders.exportCsv(query, now);
  }

  @Get('slips')
  slips(@Query(new ZodValidationPipe(slipsQuerySchema)) query: { numbers: string }): Promise<OrderSlip[]> {
    return this.orders.slips(query.numbers.split(',').map((label) => label.trim()).filter(Boolean));
  }

  @Get(':number')
  detail(@Param('number') number: string): Promise<OrderDetail> {
    return this.orders.detail(number);
  }

  @Post(':number/ship')
  @HttpCode(200)
  ship(@Param('number') number: string, @Body(new ZodValidationPipe(shipSchema)) body: ShipInput, @SignedInMember() memberId: string): Promise<OrderDetail> {
    return this.orders.ship(number, body, memberId);
  }

  @Post(':number/emails/:email')
  @HttpCode(200)
  resend(@Param('number') number: string, @Param('email') email: string, @SignedInMember() memberId: string): Promise<{ sent: boolean }> {
    return this.orders.resend(number, email, memberId);
  }

  @Post(':number/confirm')
  @HttpCode(200)
  confirm(@Param('number') number: string, @Body(new ZodValidationPipe(orderMoveSchema)) body: { from: OrderStatus }, @SignedInMember() memberId: string): Promise<OrderDetail> {
    return this.move(number, 'confirm', body.from, memberId);
  }

  @Post(':number/no-answer')
  @HttpCode(200)
  noAnswer(@Param('number') number: string, @Body(new ZodValidationPipe(orderMoveSchema)) body: { from: OrderStatus }, @SignedInMember() memberId: string): Promise<OrderDetail> {
    return this.move(number, 'no-answer', body.from, memberId);
  }

  @Post(':number/cancel')
  @HttpCode(200)
  cancel(@Param('number') number: string, @Body(new ZodValidationPipe(orderMoveSchema)) body: { from: OrderStatus }, @SignedInMember() memberId: string): Promise<OrderDetail> {
    return this.move(number, 'cancel', body.from, memberId);
  }

  @Post(':number/deliver')
  @HttpCode(200)
  deliver(@Param('number') number: string, @Body(new ZodValidationPipe(orderMoveSchema)) body: { from: OrderStatus }, @SignedInMember() memberId: string): Promise<OrderDetail> {
    return this.move(number, 'deliver', body.from, memberId);
  }

  @Post(':number/return')
  @HttpCode(200)
  markReturned(@Param('number') number: string, @Body(new ZodValidationPipe(orderMoveSchema)) body: { from: OrderStatus }, @SignedInMember() memberId: string): Promise<OrderDetail> {
    return this.move(number, 'return', body.from, memberId);
  }

  private move(number: string, move: OrderMove, from: OrderStatus, memberId: string): Promise<OrderDetail> {
    return this.orders.move(number, move, from, memberId);
  }

  @Put(':number/note')
  note(@Param('number') number: string, @Body(new ZodValidationPipe(noteSchema)) body: { note: string }): Promise<OrderDetail> {
    return this.orders.saveNote(number, body.note);
  }

  @Put(':number/details')
  correct(@Param('number') number: string, @Body(new ZodValidationPipe(correctOrderSchema)) body: Correction, @SignedInMember() memberId: string): Promise<OrderDetail> {
    return this.orders.correct(number, body, memberId);
  }
}
