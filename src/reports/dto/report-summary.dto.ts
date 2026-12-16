import { IsISO8601, IsOptional, Matches } from 'class-validator';
import { BookingStatusCountDto } from '../../members/dto/member-response.dto.js';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const FORMAT_MESSAGE = '$property must be in YYYY-MM-DD format';
const REAL_DATE_MESSAGE = '$property must be a real calendar date';

// GET /admin/reports/summary                         → ทั้งหมด
// GET /admin/reports/summary?from=2026-12-01&to=2026-12-31 → เฉพาะช่วง
// ส่งแค่ from หรือแค่ to ก็ได้ (อีกฝั่งเปิดไว้)
export class ReportSummaryQueryDto {
  /** @example 2026-12-01 */
  @IsOptional()
  @Matches(DATE_ONLY, { message: FORMAT_MESSAGE })
  @IsISO8601({ strict: true }, { message: REAL_DATE_MESSAGE }) // กันวันที่ไม่มีจริง เช่น 2026-02-30
  from?: string;

  /** @example 2026-12-31 */
  @IsOptional()
  @Matches(DATE_ONLY, { message: FORMAT_MESSAGE })
  @IsISO8601({ strict: true }, { message: REAL_DATE_MESSAGE })
  to?: string;
}

export class MoneyDto {
  /** @example THB */
  currency: string;
  /** @example 4500000 */
  amount: number;
}

export class TopCarDto {
  carId: string;
  /** @example Toyota */
  brand: string;
  /** @example Yaris Ativ */
  model: string;
  /** @example 2024 */
  year: number;
  /** @example 12 */
  bookings: number;
  revenue: MoneyDto[];
}

export class ReportSummaryDto {
  /** @example 2026-12-01 */
  from: string | null;
  /** @example 2026-12-31 */
  to: string | null;
  /** @example Asia/Bangkok */
  timezone: string;
  /** @example 42 */
  totalBookings: number;
  byStatus: BookingStatusCountDto;
  revenue: MoneyDto[];
  topCars: TopCarDto[];
}
