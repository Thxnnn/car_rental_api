import { IsISO8601, IsUUID, Matches } from 'class-validator';

// เวลาต้องเป็น ISO 8601 ที่มี offset เช่น 2026-12-20T10:00:00+07:00 หรือ ...Z
const WITH_OFFSET = /(Z|[+-]\d{2}:\d{2})$/;
const OFFSET_MESSAGE =
  '$property must include a timezone offset (e.g. +07:00 or Z)';

export class QuoteBookingDto {
  /** @example 5eed0000-0000-4000-8000-000000000001 */
  @IsUUID()
  carId: string;

  /** @example 2027-01-10T10:00:00+07:00 */
  @IsISO8601({ strict: true })
  @Matches(WITH_OFFSET, { message: OFFSET_MESSAGE })
  pickupAt: string;

  /** @example 2027-01-11T11:00:00+07:00 */
  @IsISO8601({ strict: true })
  @Matches(WITH_OFFSET, { message: OFFSET_MESSAGE })
  returnAt: string;
}

export class PriceBreakdownDto {
  /** @example 120000 */
  dailyRate: number;
  /** @example 15000 */
  hourlyRate: number;
}

export class QuoteResponseDto {
  /** @example 1 */
  days: number;
  /** @example 1 */
  hours: number;
  /** @example THB */
  currency: string;
  /** @example 135000 */
  amount: number;
  /** @example Asia/Bangkok */
  timezone: string;
  breakdown: PriceBreakdownDto;
}
