import { ApiProperty } from '@nestjs/swagger';
import { BookingResponseDto } from '../../bookings/dto/booking-response.dto.js';
import {
  PageMetaDto,
  type PaginatedDto,
} from '../../cars/dto/car-response.dto.js';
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
  @ApiProperty({ enum: UserStatus, enumName: 'UserStatus', example: 'active' })
  status: UserStatus;
  createdAt: Date;
  lastLoginAt: Date | null;
  /** @example 3 */
  bookingCount: number;
}

export class MemberListResponseDto implements PaginatedDto<MemberDto> {
  data: MemberDto[];
  meta: PageMetaDto;
}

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
  bookings: BookingResponseDto[];
}
