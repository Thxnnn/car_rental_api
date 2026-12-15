import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

// PATCH /me/bookings/:id/cancel
export class CancelBookingDto {
  /**
   * เหตุผลที่ยกเลิก (ไม่บังคับ · แอดมินเห็นข้อความนี้)
   * @example เปลี่ยนแผนการเดินทาง
   */
  @IsOptional()
  // ตัดช่องว่างหัวท้าย · ค่าว่าง = ไม่มีเหตุผล
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString()
  @MaxLength(500)
  reason?: string;
}
