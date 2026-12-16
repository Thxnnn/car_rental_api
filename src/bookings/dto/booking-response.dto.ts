import { ApiProperty } from '@nestjs/swagger';
import { AuthUserDto, TokensDto } from '../../auth/dto/auth.dto.js';
import {
  PageMetaDto,
  type PaginatedDto,
} from '../../cars/dto/car-response.dto.js';
import { BookingStatus } from '../../generated/prisma/enums.js';
import { PriceBreakdownDto } from './quote-booking.dto.js';

// รูปแบบการจองที่ API ส่งออก (ไม่ส่ง row จาก DB ตรง ๆ)

export class BookingCarDto {
  /** @example 5eed0000-0000-4000-8000-000000000001 */
  id: string;
  /** @example Toyota */
  brand: string;
  /** @example Yaris Ativ */
  model: string;
  /** @example 2024 */
  year: number;
}

export class BookingResponseDto {
  id: string;
  /** @example BK-2026-000001 */
  code: string;
  @ApiProperty({
    enum: BookingStatus,
    enumName: 'BookingStatus',
    example: 'pending',
  })
  status: BookingStatus;
  car: BookingCarDto;
  /** @example LA */
  destinationCountry: string;
  /** @example 2027-01-10T03:00:00.000Z */
  pickupAt: Date;
  /** @example 2027-01-11T04:00:00.000Z */
  returnAt: Date;
  /** @example Asia/Bangkok */
  timezone: string;
  /** @example 1 */
  days: number;
  /** @example 1 */
  hours: number;
  /** @example THB */
  currency: string;
  /** @example 135000 */
  totalAmount: number;
  breakdown: PriceBreakdownDto;
  /** @example ขอเบาะเด็ก */
  customerNote: string | null;
  rejectReason: string | null;
  approvedAt: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  createdAt: Date;
}

export class BookingListResponseDto implements PaginatedDto<BookingResponseDto> {
  data: BookingResponseDto[];
  meta: PageMetaDto;
}

export class BookingWithRegistrationResponseDto extends TokensDto {
  booking: BookingResponseDto;
  user: AuthUserDto;
}

export class BookingCustomerDto {
  id: string;
  /** @example somchai@example.com */
  email: string;
  /** @example สมชาย ใจดี */
  fullName: string;
  /** @example 0812345678 */
  phone: string | null;
}

export class AdminBookingResponseDto extends BookingResponseDto {
  customer: BookingCustomerDto;
}

export class AdminBookingListResponseDto implements PaginatedDto<AdminBookingResponseDto> {
  data: AdminBookingResponseDto[];
  meta: PageMetaDto;
}
