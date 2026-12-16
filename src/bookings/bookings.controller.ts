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
  @ApiOkResponse({ type: QuoteResponseDto })
  @ApiBadRequestResponse()
  @ApiNotFoundResponse()
  quote(@Body() dto: QuoteBookingDto): Promise<QuoteResponseDto> {
    return this.bookings.quote(dto);
  }

  // flow 1: ต้อง login (ไม่มี @Public()) · ผู้จองคือ user จาก token ไม่ใช่จาก body
  @Can.Anyone()
  @Post()
  @ApiBearerAuth()
  @ApiCreatedResponse({ type: BookingResponseDto })
  @ApiBadRequestResponse()
  @ApiUnauthorizedResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateBookingDto,
  ): Promise<BookingResponseDto> {
    return this.bookings.create(user.id, dto);
  }

  // flow 2: guest สมัคร + จองในครั้งเดียว → ได้ token กลับไปด้วย
  @Public()
  @Post('with-registration')
  @ApiCreatedResponse({ type: BookingWithRegistrationResponseDto })
  @ApiBadRequestResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  createWithRegistration(
    @Body() dto: CreateBookingWithRegistrationDto,
  ): Promise<BookingWithRegistrationResponseDto> {
    return this.bookings.createWithRegistration(dto);
  }
}
