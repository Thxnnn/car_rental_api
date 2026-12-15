import { IsISO8601, Matches } from 'class-validator';
import { BookingStatusCountDto } from '../../members/dto/member-response.dto.js';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const FORMAT_MESSAGE = '$property must be in YYYY-MM-DD format';
const REAL_DATE_MESSAGE = '$property must be a real calendar date';

// GET /admin/reports/summary?from=2026-12-01&to=2026-12-31
export class ReportSummaryQueryDto {
  /**
   * วันแรก (นับรวม) ตามเวลาไทย · กรองด้วยวันรับรถ
   * @example 2026-12-01
   */
  @Matches(DATE_ONLY, { message: FORMAT_MESSAGE })
  @IsISO8601({ strict: true }, { message: REAL_DATE_MESSAGE }) // กันวันที่ไม่มีจริง เช่น 2026-02-30
  from: string;

  /**
   * วันสุดท้าย (นับรวมทั้งวัน) ตามเวลาไทย
   * @example 2026-12-31
   */
  @Matches(DATE_ONLY, { message: FORMAT_MESSAGE })
  @IsISO8601({ strict: true }, { message: REAL_DATE_MESSAGE })
  to: string;
}

/** ยอดเงินของสกุลเดียว (หน่วยย่อย) */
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
  /**
   * จำนวนการจองที่อนุมัติแล้ว
   * @example 12
   */
  bookings: number;
  /** รายได้ของรถคันนี้ แยกตามสกุลเงิน */
  revenue: MoneyDto[];
}

export class ReportSummaryDto {
  /** @example 2026-12-01 */
  from: string;
  /** @example 2026-12-31 */
  to: string;
  /**
   * timezone ที่ใช้ตีความ from / to
   * @example Asia/Bangkok
   */
  timezone: string;
  /**
   * จำนวนการจองทั้งหมดในช่วง (ทุกสถานะ)
   * @example 42
   */
  totalBookings: number;
  byStatus: BookingStatusCountDto;
  /** รายได้ = การจองที่ approved เท่านั้น · แยกตามสกุลเงิน (ไม่มี = []) */
  revenue: MoneyDto[];
  /** 5 อันดับรถที่ถูกจอง (approved) มากที่สุด */
  topCars: TopCarDto[];
}
