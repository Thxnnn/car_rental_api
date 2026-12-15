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
  /**
   * ค้นหาจากรหัสการจอง / ชื่อ / อีเมลลูกค้า / ยี่ห้อ / รุ่น / ปีรถ (ไม่สนตัวพิมพ์เล็กใหญ่)
   * หลายคำ = ทุกคำต้องเจอ เช่น "somchai yaris" · ปีต้องพิมพ์ครบ 4 หลัก
   * @example BK-2026
   */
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

  /** ประเทศปลายทาง ISO 3166-1 alpha-2 เช่น TH (รับตัวเล็กได้) */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z]{2}$/, { message: 'country must be a 2-letter ISO code' })
  country?: string;

  /** เฉพาะการจองของรถคันนี้ */
  @IsOptional()
  @IsUUID()
  carId?: string;

  /**
   * ช่วงเวลา: การจองที่ช่วงเช่า (pickupAt–returnAt) ทับกับช่วง from–to
   * ส่งค่าเดียวก็ได้ · ISO 8601 เช่น 2026-12-01T00:00:00+07:00
   */
  @IsOptional()
  @IsISO8601({ strict: true })
  from?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  to?: string;
}

// POST /admin/bookings/:id/reject
export class RejectBookingDto {
  /**
   * เหตุผลที่ปฏิเสธ (ลูกค้าเห็นข้อความนี้)
   * @example รถไม่พร้อมใช้งานในช่วงเวลาดังกล่าว
   */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;
}
