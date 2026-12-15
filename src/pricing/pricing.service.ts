import { BadRequestException, Injectable } from '@nestjs/common';

// กฎราคา (สรุปไว้ใน README หัวข้อ "กฎคำนวณราคา")
const MINUTES_PER_DAY = 24 * 60;
/** เศษเกินกี่ชั่วโมงแล้วปัดเป็น 1 วัน */
const HOURLY_CAP_MINUTES = 8 * 60;
/** คืนรถหลังเวลานี้ (เวลาท้องถิ่นของรถ) → เศษปัดเป็น 1 วัน */
const CUTOFF_MINUTES = 14 * 60;
/** เช่าขั้นต่ำ */
const MIN_RENTAL_MINUTES = 60;
/** เลือกเวลาได้ทีละกี่นาที (นับตามนาฬิกาท้องถิ่นของรถ) */
const TIME_STEP_MINUTES = 30;

export interface PriceInput {
  pickupAt: Date;
  returnAt: Date;
  /** IANA timezone ของรถ เช่น Asia/Bangkok */
  timezone: string;
  /** หน่วยย่อย */
  hourlyRate: number;
  /** หน่วยย่อย */
  dailyRate: number;
}

export interface PriceResult {
  days: number;
  hours: number;
  /** หน่วยย่อย */
  amount: number;
}

/**
 * คำนวณค่าเช่า · ไม่ยุ่งกับ DB และ HTTP นอกจากโยน 400 เมื่อเวลาไม่ถูกต้อง
 * ใช้ทั้งตอน quote และตอนสร้าง booking จริง (server เป็นคนคิดราคาเสมอ)
 */
@Injectable()
export class PricingService {
  calculate(input: PriceInput): PriceResult {
    const { pickupAt, returnAt, timezone, hourlyRate, dailyRate } = input;
    this.validateTimes(pickupAt, returnAt, timezone);

    // 1) นับรอบละ 24 ชม. จากเวลารับรถ
    const totalMinutes = (returnAt.getTime() - pickupAt.getTime()) / 60_000;
    let days = Math.floor(totalMinutes / MINUTES_PER_DAY);
    const remainderMinutes = totalMinutes - days * MINUTES_PER_DAY;
    let hours = 0;

    // 2) ตัดสินเศษที่เหลือ
    if (remainderMinutes > 0) {
      const returnClock = localMinutesOfDay(returnAt, timezone);
      const overHourlyCap = remainderMinutes > HOURLY_CAP_MINUTES;
      const afterCutoff = returnClock > CUTOFF_MINUTES;

      if (overHourlyCap || afterCutoff) {
        days += 1;
      } else {
        hours = Math.ceil(remainderMinutes / 60); // เศษนาทีปัดขึ้น
        // ค่ารายชั่วโมงในรอบเดียวไม่เกินราคา 1 วัน → คิดเป็น 1 วันแทน
        if (hours * hourlyRate > dailyRate) {
          days += 1;
          hours = 0;
        }
      }
    }

    // 3) รวมราคา
    return { days, hours, amount: days * dailyRate + hours * hourlyRate };
  }

  private validateTimes(pickupAt: Date, returnAt: Date, timezone: string) {
    if (Number.isNaN(pickupAt.getTime()) || Number.isNaN(returnAt.getTime())) {
      throw new BadRequestException('pickupAt and returnAt must be valid dates');
    }
    if (returnAt <= pickupAt) {
      throw new BadRequestException('returnAt must be after pickupAt');
    }
    if (returnAt.getTime() - pickupAt.getTime() < MIN_RENTAL_MINUTES * 60_000) {
      throw new BadRequestException(
        `Minimum rental is ${MIN_RENTAL_MINUTES} minutes`,
      );
    }
    for (const [name, date] of [
      ['pickupAt', pickupAt],
      ['returnAt', returnAt],
    ] as const) {
      const onStep =
        date.getUTCSeconds() === 0 &&
        date.getUTCMilliseconds() === 0 &&
        localMinutesOfDay(date, timezone) % TIME_STEP_MINUTES === 0;
      if (!onStep) {
        throw new BadRequestException(
          `${name} must be on a ${TIME_STEP_MINUTES}-minute step (e.g. 10:00, 10:30)`,
        );
      }
    }
  }
}

const formatters = new Map<string, Intl.DateTimeFormat>();

/** นาทีของวันตามนาฬิกาท้องถิ่น เช่น 14:30 ที่ Asia/Bangkok → 870 */
export function localMinutesOfDay(date: Date, timezone: string): number {
  let fmt = formatters.get(timezone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(timezone, fmt);
  }
  const parts = fmt.formatToParts(date);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value);
  return hour * 60 + minute;
}
