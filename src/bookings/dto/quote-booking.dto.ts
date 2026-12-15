import { IsISO8601, IsUUID, Matches } from 'class-validator';

// เวลาต้องเป็น ISO 8601 ที่มี offset เช่น 2026-12-20T10:00:00+07:00 หรือ ...Z
const WITH_OFFSET = /(Z|[+-]\d{2}:\d{2})$/;
const OFFSET_MESSAGE = '$property must include a timezone offset (e.g. +07:00 or Z)';

export class QuoteBookingDto {
  /** @example 5eed0000-0000-4000-8000-000000000001 */
  @IsUUID()
  carId: string;

  /**
   * เวลารับรถ · ISO 8601 ต้องมี offset (+07:00 หรือ Z) · ทีละ 30 นาทีตามนาฬิกาของรถ · ไม่มีวินาที
   * @example 2027-01-10T10:00:00+07:00
   */
  @IsISO8601({ strict: true })
  @Matches(WITH_OFFSET, { message: OFFSET_MESSAGE })
  pickupAt: string;

  /**
   * เวลาคืนรถ · กฎเดียวกับ pickupAt · ต้องหลัง pickupAt อย่างน้อย 1 ชั่วโมง
   * @example 2027-01-11T11:00:00+07:00
   */
  @IsISO8601({ strict: true })
  @Matches(WITH_OFFSET, { message: OFFSET_MESSAGE })
  returnAt: string;
}

export class PriceBreakdownDto {
  /**
   * เรทรายวันที่ใช้คิด (หน่วยย่อย)
   * @example 120000
   */
  dailyRate: number;
  /**
   * เรทรายชั่วโมงที่ใช้คิด (หน่วยย่อย)
   * @example 15000
   */
  hourlyRate: number;
}

export class QuoteResponseDto {
  /** @example 1 */
  days: number;
  /** @example 1 */
  hours: number;
  /** @example THB */
  currency: string;
  /**
   * ราคารวม หน่วยย่อย (สตางค์/cent) · 135000 = 1,350.00 บาท
   * @example 135000
   */
  amount: number;
  /** @example Asia/Bangkok */
  timezone: string;
  breakdown: PriceBreakdownDto;
}
