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
@ApiUnauthorizedResponse()
@Controller('me/bookings')
export class MeBookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  @ApiOkResponse({ type: BookingListResponseDto })
  findMine(
    @CurrentUser() user: AuthUser,
    @Query() query: ListMyBookingsQueryDto,
  ): Promise<BookingListResponseDto> {
    return this.bookings.findMine(user.id, query);
  }

  // id ที่ไม่ใช่ uuid ตอบ 404 แบบเดียวกับหาไม่เจอ
  @Get(':id')
  @ApiOkResponse({ type: BookingResponseDto })
  @ApiNotFoundResponse()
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
  @ApiOkResponse({ type: BookingResponseDto })
  @ApiBadRequestResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse()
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
