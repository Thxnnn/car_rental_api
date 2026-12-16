import { IsISO8601, IsOptional, Matches } from 'class-validator';
import { BookingStatusCountDto } from '../../members/dto/member-response.dto.js';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const FORMAT_MESSAGE = '$property must be in YYYY-MM-DD format';
const REAL_DATE_MESSAGE = '$property must be a real calendar date';

// GET /admin/reports/summary                         → ทั้งหมด
// GET /admin/reports/summary?from=2026-12-01&to=2026-12-31 → เฉพาะช่วง
// ส่งแค่ from หรือแค่ to ก็ได้ (อีกฝั่งเปิดไว้)
export class ReportSummaryQueryDto {
  /**
   * วันแรก (นับรวม) ตามเวลาไทย · กรองด้วยวันรับรถ · ไม่ส่ง = ไม่จำกัดวันเริ่ม
   * @example 2026-12-01
   */
  @IsOptional()
  @Matches(DATE_ONLY, { message: FORMAT_MESSAGE })
  @IsISO8601({ strict: true }, { message: REAL_DATE_MESSAGE }) // กันวันที่ไม่มีจริง เช่น 2026-02-30
  from?: string;

  /**
   * วันสุดท้าย (นับรวมทั้งวัน) ตามเวลาไทย · ไม่ส่ง = ไม่จำกัดวันสิ้นสุด
   * @example 2026-12-31
   */
  @IsOptional()
  @Matches(DATE_ONLY, { message: FORMAT_MESSAGE })
  @IsISO8601({ strict: true }, { message: REAL_DATE_MESSAGE })
  to?: string;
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
  /**
   * วันแรกที่กรอง · null = ไม่ได้กรอง (ตั้งแต่ต้น)
   * @example 2026-12-01
   */
  from: string | null;
  /**
   * วันสุดท้ายที่กรอง · null = ไม่ได้กรอง (จนถึงปัจจุบัน/อนาคต)
   * @example 2026-12-31
   */
  to: string | null;
  /**
   * timezone ที่ใช้ตีความ from / to
   * @example Asia/Bangkok
   */
  timezone: string;
  /**
   * จำนวนการจองทั้งหมดในช่วง (ทุกสถานะ) · ไม่กรอง = ทั้งหมด
   * @example 42
   */
  totalBookings: number;
  byStatus: BookingStatusCountDto;
  /** รายได้ = การจองที่ approved เท่านั้น · แยกตามสกุลเงิน (ไม่มี = []) */
  revenue: MoneyDto[];
  /** 5 อันดับรถที่ถูกจอง (approved) มากที่สุด */
  topCars: TopCarDto[];
}
