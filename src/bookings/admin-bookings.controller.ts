import {
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdminPolicy } from '../auth/admin.policy.js';
import type { AuthUser } from '../users/user.types.js';
import { AdminBookingsService } from './admin-bookings.service.js';
import {
  ListAdminBookingsQueryDto,
  RejectBookingDto,
} from './dto/admin-booking.dto.js';
import {
  AdminBookingListResponseDto,
  AdminBookingResponseDto,
} from './dto/booking-response.dto.js';

// id ที่ไม่ใช่ uuid ตอบ 404 แบบเดียวกับหาไม่เจอ
const bookingId = new ParseUUIDPipe({
  exceptionFactory: () => new NotFoundException('Booking not found'),
});

// แอดมินเท่านั้น: ไม่ login → 401 · login แล้วแต่ไม่ใช่ admin → 403
@ApiTags('Admin: bookings')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@Can(AdminPolicy, 'access')
@Controller('admin/bookings')
export class AdminBookingsController {
  constructor(private readonly bookings: AdminBookingsService) {}

  @Get()
  @ApiOkResponse({ type: AdminBookingListResponseDto })
  @ApiBadRequestResponse()
  findAll(
    @Query() query: ListAdminBookingsQueryDto,
  ): Promise<AdminBookingListResponseDto> {
    return this.bookings.findAll(query);
  }

  @Get(':id')
  @ApiOkResponse({ type: AdminBookingResponseDto })
  @ApiNotFoundResponse()
  findOne(
    @Param('id', bookingId) id: string,
  ): Promise<AdminBookingResponseDto> {
    return this.bookings.findOne(id);
  }

  @Post(':id/approve')
  @HttpCode(200)
  @ApiOkResponse({ type: AdminBookingResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  approve(
    @CurrentUser() admin: AuthUser,
    @Param('id', bookingId) id: string,
  ): Promise<AdminBookingResponseDto> {
    return this.bookings.approve(admin.id, id);
  }

  @Post(':id/reject')
  @HttpCode(200)
  @ApiOkResponse({ type: AdminBookingResponseDto })
  @ApiBadRequestResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  reject(
    @Param('id', bookingId) id: string,
    @Body() dto: RejectBookingDto,
  ): Promise<AdminBookingResponseDto> {
    return this.bookings.reject(id, dto.reason);
  }
}
