import { BadRequestException } from '@nestjs/common';
import { localMinutesOfDay, PricingService } from './pricing.service.js';

// เรทตามตัวอย่างในเอกสาร: hourly 100 บาท, daily 1,500 บาท (หน่วยสตางค์)
const HOURLY = 10_000;
const DAILY = 150_000;
const TZ = 'Asia/Bangkok';

const service = new PricingService();

function price(
  pickup: string,
  ret: string,
  opts: Partial<{ timezone: string; hourlyRate: number; dailyRate: number }> = {},
) {
  return service.calculate({
    pickupAt: new Date(pickup),
    returnAt: new Date(ret),
    timezone: opts.timezone ?? TZ,
    hourlyRate: opts.hourlyRate ?? HOURLY,
    dailyRate: opts.dailyRate ?? DAILY,
  });
}

describe('PricingService', () => {
  describe('examples from API.md', () => {
    it.each([
      ['10:00 → 12:00 same day = 2 hours', '2026-12-20T10:00:00+07:00', '2026-12-20T12:00:00+07:00', 0, 2, 20_000],
      ['10:00 → 15:00 same day = 1 day (return after 14:00)', '2026-12-20T10:00:00+07:00', '2026-12-20T15:00:00+07:00', 1, 0, 150_000],
      ['09:00 → 18:00 same day = 1 day (over 8 hours)', '2026-12-20T09:00:00+07:00', '2026-12-20T18:00:00+07:00', 1, 0, 150_000],
      ['10:00 → 11:00 next day = 1 day 1 hour', '2026-12-20T10:00:00+07:00', '2026-12-21T11:00:00+07:00', 1, 1, 160_000],
      ['10:00 Mon → 16:00 Tue = 2 days', '2026-12-21T10:00:00+07:00', '2026-12-22T16:00:00+07:00', 2, 0, 300_000],
    ])('%s', (_label, pickup, ret, days, hours, amount) => {
      expect(price(pickup, ret)).toEqual({ days, hours, amount });
    });
  });

  describe('edge cases', () => {
    it('exact multiples of 24 hours have no extra charge', () => {
      expect(price('2026-12-20T10:00:00+07:00', '2026-12-23T10:00:00+07:00')).toEqual({ days: 3, hours: 0, amount: 450_000 });
    });

    it('returning exactly at 14:00 is still hourly', () => {
      expect(price('2026-12-20T10:00:00+07:00', '2026-12-20T14:00:00+07:00')).toEqual({ days: 0, hours: 4, amount: 40_000 });
    });

    it('returning at 14:30 counts as a day', () => {
      expect(price('2026-12-20T13:00:00+07:00', '2026-12-20T14:30:00+07:00')).toEqual({ days: 1, hours: 0, amount: 150_000 });
    });

    it('exactly 8 hours (returning by 14:00) is still hourly', () => {
      expect(price('2026-12-20T06:00:00+07:00', '2026-12-20T14:00:00+07:00')).toEqual({ days: 0, hours: 8, amount: 80_000 });
    });

    it('rounds leftover minutes up to a full hour', () => {
      expect(price('2026-12-20T10:00:00+07:00', '2026-12-20T11:30:00+07:00')).toEqual({ days: 0, hours: 2, amount: 20_000 });
    });

    it('overnight return before 14:00 is hourly', () => {
      expect(price('2026-12-20T22:00:00+07:00', '2026-12-21T01:00:00+07:00')).toEqual({ days: 0, hours: 3, amount: 30_000 });
    });

    it('caps the hourly part at one daily rate', () => {
      // 5 ชม. × 400 = 2,000 > 1,500 → คิด 1 วัน
      expect(price('2026-12-20T08:00:00+07:00', '2026-12-20T13:00:00+07:00', { hourlyRate: 40_000 })).toEqual({ days: 1, hours: 0, amount: 150_000 });
    });

    it('uses the car timezone, not the offset the client sent', () => {
      // 12:00 ที่กรุงเทพ = 14:00 ที่โตเกียว → ไม่เลย 14:00 แต่ 13:00 กรุงเทพ = 15:00 โตเกียว → เลย
      const pickup = '2026-12-20T10:00:00+07:00';
      expect(price(pickup, '2026-12-20T12:00:00+07:00', { timezone: 'Asia/Tokyo' }).days).toBe(0);
      expect(price(pickup, '2026-12-20T13:00:00+07:00', { timezone: 'Asia/Tokyo' }).days).toBe(1);
      expect(price(pickup, '2026-12-20T13:00:00+07:00').days).toBe(0);
    });
  });

  describe('validation', () => {
    it.each([
      ['return before pickup', '2026-12-20T12:00:00+07:00', '2026-12-20T10:00:00+07:00', 'returnAt must be after pickupAt'],
      ['return equals pickup', '2026-12-20T10:00:00+07:00', '2026-12-20T10:00:00+07:00', 'returnAt must be after pickupAt'],
      ['shorter than 1 hour', '2026-12-20T10:00:00+07:00', '2026-12-20T10:30:00+07:00', 'Minimum rental is 60 minutes'],
      ['pickup not on a 30-minute step', '2026-12-20T10:15:00+07:00', '2026-12-20T12:00:00+07:00', 'pickupAt must be on a 30-minute step'],
      ['return has seconds', '2026-12-20T10:00:00+07:00', '2026-12-20T12:00:30+07:00', 'returnAt must be on a 30-minute step'],
      ['invalid date', 'not-a-date', '2026-12-20T12:00:00+07:00', 'must be valid dates'],
    ])('rejects %s', (_label, pickup, ret, message) => {
      expect(() => price(pickup, ret)).toThrow(BadRequestException);
      expect(() => price(pickup, ret)).toThrow(message);
    });

    it('checks the 30-minute step on the car local clock (Nepal is UTC+05:45)', () => {
      // 10:00 ที่เนปาล = 04:15 UTC → ใช้ได้
      expect(() => price('2026-12-20T10:00:00+05:45', '2026-12-20T12:00:00+05:45', { timezone: 'Asia/Kathmandu' })).not.toThrow();
      // 10:00 ที่กรุงเทพ = 09:15 ที่เนปาล → ไม่ลงช่วง 30 นาทีของรถ
      expect(() => price('2026-12-20T10:00:00+07:00', '2026-12-20T12:00:00+07:00', { timezone: 'Asia/Kathmandu' })).toThrow('pickupAt must be on a 30-minute step');
    });
  });

  it('localMinutesOfDay reads the clock in the given timezone', () => {
    const date = new Date('2026-12-20T07:30:00Z');
    expect(localMinutesOfDay(date, 'Asia/Bangkok')).toBe(14 * 60 + 30);
    expect(localMinutesOfDay(date, 'UTC')).toBe(7 * 60 + 30);
  });
});
