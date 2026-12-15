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
  ApiOperation,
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
@ApiUnauthorizedResponse({ description: 'ไม่ได้ส่ง token หรือ token หมดอายุ' })
@ApiForbiddenResponse({ description: 'ไม่ใช่แอดมิน' })
@Can(AdminPolicy, 'access')
@Controller('admin/bookings')
export class AdminBookingsController {
  constructor(private readonly bookings: AdminBookingsService) {}

  @Get()
  @ApiOperation({
    summary:
      'การจองทั้งหมด + ค้นหา / filter · ?status=pending = คิวรออนุมัติ (เก่าสุดก่อน)',
  })
  @ApiOkResponse({ type: AdminBookingListResponseDto })
  @ApiBadRequestResponse({
    description: 'query ผิด เช่น country ไม่ใช่ 2 ตัวอักษร หรือ from ไม่อยู่ก่อน to',
  })
  findAll(
    @Query() query: ListAdminBookingsQueryDto,
  ): Promise<AdminBookingListResponseDto> {
    return this.bookings.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'รายละเอียดการจอง (พร้อมข้อมูลผู้จอง)' })
  @ApiOkResponse({ type: AdminBookingResponseDto })
  @ApiNotFoundResponse({ description: 'ไม่มีการจองนี้' })
  findOne(@Param('id', bookingId) id: string): Promise<AdminBookingResponseDto> {
    return this.bookings.findOne(id);
  }

  @Post(':id/approve')
  @HttpCode(200)
  @ApiOperation({ summary: 'อนุมัติ (pending → approved)' })
  @ApiOkResponse({ type: AdminBookingResponseDto })
  @ApiNotFoundResponse({ description: 'ไม่มีการจองนี้' })
  @ApiConflictResponse({ description: 'การจองไม่ได้อยู่ในสถานะ pending แล้ว' })
  approve(
    @CurrentUser() admin: AuthUser,
    @Param('id', bookingId) id: string,
  ): Promise<AdminBookingResponseDto> {
    return this.bookings.approve(admin.id, id);
  }

  @Post(':id/reject')
  @HttpCode(200)
  @ApiOperation({ summary: 'ปฏิเสธ พร้อมเหตุผล (pending → rejected)' })
  @ApiOkResponse({ type: AdminBookingResponseDto })
  @ApiBadRequestResponse({ description: 'ไม่ได้ใส่เหตุผล หรือยาวเกิน 500 ตัวอักษร' })
  @ApiNotFoundResponse({ description: 'ไม่มีการจองนี้' })
  @ApiConflictResponse({ description: 'การจองไม่ได้อยู่ในสถานะ pending แล้ว' })
  reject(
    @Param('id', bookingId) id: string,
    @Body() dto: RejectBookingDto,
  ): Promise<AdminBookingResponseDto> {
    return this.bookings.reject(id, dto.reason);
  }
}
