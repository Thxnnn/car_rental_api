import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../users/user.types.js';
import { BookingsService } from './bookings.service.js';
import {
  BookingResponseDto,
  BookingWithRegistrationResponseDto,
} from './dto/booking-response.dto.js';
import {
  CreateBookingDto,
  CreateBookingWithRegistrationDto,
} from './dto/create-booking.dto.js';
import { QuoteBookingDto, QuoteResponseDto } from './dto/quote-booking.dto.js';

@ApiTags('Bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  // public: ดูราคาได้โดยไม่ต้อง login · POST ที่ไม่ได้สร้างข้อมูล → ตอบ 200 แทน 201
  @Public()
  @Post('quote')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'คำนวณราคา preview (ไม่บันทึก)' })
  @ApiOkResponse({ type: QuoteResponseDto })
  @ApiBadRequestResponse({ description: 'body ผิด หรือเวลาผิดกฎ (ไม่มี offset, ไม่ใช่ทีละ 30 นาที, ต่ำกว่า 1 ชม.)' })
  @ApiNotFoundResponse({ description: 'ไม่มีรถคันนี้ หรือรถปิดให้เช่า' })
  quote(@Body() dto: QuoteBookingDto): Promise<QuoteResponseDto> {
    return this.bookings.quote(dto);
  }

  // flow 1: ต้อง login (ไม่มี @Public()) · ผู้จองคือ user จาก token ไม่ใช่จาก body
  @Can.Anyone()
  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'จองรถ (ต้อง login) → status pending' })
  @ApiCreatedResponse({ type: BookingResponseDto })
  @ApiBadRequestResponse({ description: 'body ผิด · เวลาผิดกฎ · รับรถย้อนหลัง · รถไปประเทศนี้ไม่ได้' })
  @ApiUnauthorizedResponse({ description: 'ไม่ได้ส่ง token หรือ token หมดอายุ' })
  @ApiNotFoundResponse({ description: 'ไม่มีรถคันนี้ หรือรถปิดให้เช่า' })
  @ApiConflictResponse({ description: 'รถถูกจองช่วงเวลานี้แล้ว' })
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateBookingDto,
  ): Promise<BookingResponseDto> {
    return this.bookings.create(user.id, dto);
  }

  // flow 2: guest สมัคร + จองในครั้งเดียว → ได้ token กลับไปด้วย
  @Public()
  @Post('with-registration')
  @ApiOperation({
    summary: 'สมัครสมาชิก + จองในครั้งเดียว',
    description: 'ถ้าจองไม่สำเร็จ บัญชีจะไม่ถูกสร้าง · สำเร็จแล้วได้ token กลับไป (login ให้เลย)',
  })
  @ApiCreatedResponse({ type: BookingWithRegistrationResponseDto })
  @ApiBadRequestResponse({ description: 'body ผิด (รวมถึง account.*) · เวลาผิดกฎ · รับรถย้อนหลัง · รถไปประเทศนี้ไม่ได้' })
  @ApiNotFoundResponse({ description: 'ไม่มีรถคันนี้ หรือรถปิดให้เช่า' })
  @ApiConflictResponse({ description: 'email นี้สมัครแล้ว หรือรถถูกจองช่วงเวลานี้แล้ว' })
  createWithRegistration(
    @Body() dto: CreateBookingWithRegistrationDto,
  ): Promise<BookingWithRegistrationResponseDto> {
    return this.bookings.createWithRegistration(dto);
  }
}
