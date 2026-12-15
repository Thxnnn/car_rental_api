import { ApiProperty } from '@nestjs/swagger';
import { AuthUserDto, TokensDto } from '../../auth/dto/auth.dto.js';
import { PageMetaDto, type PaginatedDto } from '../../cars/dto/car-response.dto.js';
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
  @ApiProperty({ enum: BookingStatus, enumName: 'BookingStatus', example: 'pending' })
  status: BookingStatus;
  car: BookingCarDto;
  /**
   * ประเทศปลายทาง ISO 3166-1 alpha-2
   * @example LA
   */
  destinationCountry: string;
  /**
   * เวลารับรถ (ตอบเป็น UTC เสมอ) · แปลงเป็นเวลาท้องถิ่นด้วย timezone ก่อนแสดง
   * @example 2027-01-10T03:00:00.000Z
   */
  pickupAt: Date;
  /** @example 2027-01-11T04:00:00.000Z */
  returnAt: Date;
  /**
   * timezone ของรถตอนจอง
   * @example Asia/Bangkok
   */
  timezone: string;
  /** @example 1 */
  days: number;
  /** @example 1 */
  hours: number;
  /** @example THB */
  currency: string;
  /**
   * ราคารวม หน่วยย่อย · server คำนวณตอนจอง
   * @example 135000
   */
  totalAmount: number;
  /** เรทที่ใช้คิดตอนจอง (snapshot · admin แก้เรทรถทีหลังก็ไม่เปลี่ยน) */
  breakdown: PriceBreakdownDto;
  /** @example ขอเบาะเด็ก */
  customerNote: string | null;
  /** เหตุผลที่แอดมินปฏิเสธ (มีเมื่อ status = rejected) */
  rejectReason: string | null;
  approvedAt: Date | null;
  /** เวลาที่ยกเลิก (มีเมื่อ status = cancelled) */
  cancelledAt: Date | null;
  /** เหตุผลที่ลูกค้ายกเลิก (ไม่บังคับ) */
  cancelReason: string | null;
  createdAt: Date;
}

export class BookingListResponseDto implements PaginatedDto<BookingResponseDto> {
  data: BookingResponseDto[];
  meta: PageMetaDto;
}

/** POST /bookings/with-registration → การจอง + token (login ให้เลย) */
export class BookingWithRegistrationResponseDto extends TokensDto {
  booking: BookingResponseDto;
  user: AuthUserDto;
}

/** ผู้จอง (เห็นเฉพาะฝั่งแอดมิน) */
export class BookingCustomerDto {
  id: string;
  /** @example somchai@example.com */
  email: string;
  /** @example สมชาย ใจดี */
  fullName: string;
  /** @example 0812345678 */
  phone: string | null;
}

/** การจองในมุมแอดมิน = ข้อมูลการจอง + ผู้จอง */
export class AdminBookingResponseDto extends BookingResponseDto {
  customer: BookingCustomerDto;
}

export class AdminBookingListResponseDto
  implements PaginatedDto<AdminBookingResponseDto>
{
  data: AdminBookingResponseDto[];
  meta: PageMetaDto;
}
