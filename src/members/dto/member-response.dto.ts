import { ApiProperty } from '@nestjs/swagger';
import { BookingResponseDto } from '../../bookings/dto/booking-response.dto.js';
import { PageMetaDto, type PaginatedDto } from '../../cars/dto/car-response.dto.js';
import { UserRole, UserStatus } from '../../generated/prisma/enums.js';

// ไม่มี passwordHash ในทุก response ของสมาชิก

export class MemberDto {
  id: string;
  /** @example somchai@mail.com */
  email: string;
  /** @example สมชาย ใจดี */
  fullName: string;
  /** @example 0812345678 */
  phone: string | null;
  @ApiProperty({ enum: UserRole, enumName: 'UserRole', example: 'customer' })
  role: UserRole;
  /** inactive = ถูกระงับ login ไม่ได้ */
  @ApiProperty({ enum: UserStatus, enumName: 'UserStatus', example: 'active' })
  status: UserStatus;
  /** วันที่สมัคร */
  createdAt: Date;
  /**
   * login ด้วยรหัสผ่านสำเร็จครั้งล่าสุด (รวมตอนสมัคร ไม่นับ refresh token)
   * null = ยังไม่เคย login ตั้งแต่เริ่มเก็บข้อมูลนี้ หรือแอดมินสร้างบัญชีให้แล้วยังไม่เคยเข้า
   */
  lastLoginAt: Date | null;
  /**
   * จำนวนการจองทั้งหมด (ทุกสถานะ)
   * @example 3
   */
  bookingCount: number;
}

export class MemberListResponseDto implements PaginatedDto<MemberDto> {
  data: MemberDto[];
  meta: PageMetaDto;
}

/** จำนวนการจองแยกตามสถานะ (สถานะที่ไม่มีเป็น 0) */
export class BookingStatusCountDto {
  /** @example 1 */
  pending: number;
  /** @example 2 */
  approved: number;
  /** @example 0 */
  rejected: number;
  /** @example 0 */
  cancelled: number;
}

export class MemberDetailDto extends MemberDto {
  bookingsByStatus: BookingStatusCountDto;
  /** ประวัติการจองทั้งหมด ใหม่สุดก่อน */
  bookings: BookingResponseDto[];
}
