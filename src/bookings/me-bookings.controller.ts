import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../users/user.types.js';
import { BookingsService } from './bookings.service.js';
import { CancelBookingDto } from './dto/cancel-booking.dto.js';
import {
  BookingListResponseDto,
  BookingResponseDto,
} from './dto/booking-response.dto.js';
import { ListMyBookingsQueryDto } from './dto/list-my-bookings-query.dto.js';

// ต้อง login ทุกเส้น (ทุก role) · เห็นเฉพาะการจองของตัวเอง (กรองด้วย userId ใน query)
@Can.Anyone()
@ApiTags('My bookings')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'ไม่ได้ส่ง token หรือ token หมดอายุ' })
@Controller('me/bookings')
export class MeBookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  @ApiOperation({ summary: 'การจองของฉัน (ใหม่สุดก่อน)' })
  @ApiOkResponse({ type: BookingListResponseDto })
  findMine(
    @CurrentUser() user: AuthUser,
    @Query() query: ListMyBookingsQueryDto,
  ): Promise<BookingListResponseDto> {
    return this.bookings.findMine(user.id, query);
  }

  // id ที่ไม่ใช่ uuid ตอบ 404 แบบเดียวกับหาไม่เจอ
  @Get(':id')
  @ApiOperation({ summary: 'รายละเอียดการจองของฉัน' })
  @ApiOkResponse({ type: BookingResponseDto })
  @ApiNotFoundResponse({ description: 'ไม่มีการจองนี้ หรือเป็นของคนอื่น' })
  findOne(
    @CurrentUser() user: AuthUser,
    @Param(
      'id',
      new ParseUUIDPipe({
        exceptionFactory: () => new NotFoundException('Booking not found'),
      }),
    )
    id: string,
  ): Promise<BookingResponseDto> {
    return this.bookings.findMineOne(user.id, id);
  }

  @Patch(':id/cancel')
  @ApiOperation({
    summary: 'ยกเลิกการจองของฉัน (pending → cancelled)',
    description:
      'ยกเลิกได้เฉพาะการจองที่ยังรออนุมัติ · ยกเลิกแล้วช่วงเวลานั้นว่างให้คนอื่นจองได้ทันที',
  })
  @ApiOkResponse({ type: BookingResponseDto })
  @ApiBadRequestResponse({ description: 'body ผิด (reason ยาวเกิน 500 ตัว)' })
  @ApiNotFoundResponse({ description: 'ไม่มีการจองนี้ หรือเป็นของคนอื่น' })
  @ApiConflictResponse({
    description: 'การจองไม่ได้อยู่ในสถานะ pending แล้ว',
  })
  cancel(
    @CurrentUser() user: AuthUser,
    @Param(
      'id',
      new ParseUUIDPipe({
        exceptionFactory: () => new NotFoundException('Booking not found'),
      }),
    )
    id: string,
    @Body() dto: CancelBookingDto,
  ): Promise<BookingResponseDto> {
    return this.bookings.cancelMine(user.id, id, dto.reason);
  }
}
