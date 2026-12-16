import { Transform } from 'class-transformer';
import {
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { ListMyBookingsQueryDto } from './list-my-bookings-query.dto.js';

// GET /admin/bookings?search=&status=&country=&carId=&from=&to=&page=&limit=
// status / page / limit ใช้ชุดเดียวกับฝั่งลูกค้า + ตัวค้นหาและตัวกรองเฉพาะแอดมิน
export class ListAdminBookingsQueryDto extends ListMyBookingsQueryDto {
  /** @example BK-2026 */
  @IsOptional()
  // ตัดช่องว่างหัวท้าย + ยุบช่องว่างซ้ำ · ค่าว่าง = ไม่ค้นหา
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value.trim().replace(/\s+/g, ' ') || undefined
      : value,
  )
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z]{2}$/, { message: 'country must be a 2-letter ISO code' })
  country?: string;

  @IsOptional()
  @IsUUID()
  carId?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  from?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  to?: string;
}

// POST /admin/bookings/:id/reject
export class RejectBookingDto {
  /** @example รถไม่พร้อมใช้งานในช่วงเวลาดังกล่าว */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;
}
