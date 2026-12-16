import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { BookingStatus } from '../generated/prisma/enums.js';
import type { BookingStatusCountDto } from '../members/dto/member-response.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  MoneyDto,
  ReportSummaryDto,
  ReportSummaryQueryDto,
} from './dto/report-summary.dto.js';

/** ตีความ from / to ตามเวลาไทย (ไม่มี daylight saving → +07:00 ตลอด) */
export const REPORT_TIMEZONE = 'Asia/Bangkok';
const REPORT_OFFSET = '+07:00';
const TOP_CARS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * สรุปการจองที่ "วันรับรถ" อยู่ในช่วง from–to (เวลาไทย · นับรวมทั้งสองวัน)
   * ไม่ส่ง from / to = ไม่จำกัดฝั่งนั้น · ไม่ส่งทั้งคู่ = สรุปทั้งหมด
   * รายได้และรถยอดนิยมนับเฉพาะ approved · เงินแยกตามสกุล (รถแต่ละคันใช้สกุลต่างกันได้)
   */
  async summary(query: ReportSummaryQueryDto): Promise<ReportSummaryDto> {
    const { start, end } = toRange(query.from, query.to);
    const inRange: Prisma.BookingWhereInput =
      start || end ? { pickupAt: { gte: start, lt: end } } : {};
    const approved = { ...inRange, status: BookingStatus.approved };

    const [statusRows, revenueRows, topRows] = await this.prisma.$transaction([
      this.prisma.booking.groupBy({
        by: ['status'],
        where: inRange,
        _count: { _all: true },
        orderBy: { status: 'asc' },
      }),
      this.prisma.booking.groupBy({
        by: ['currency'],
        where: approved,
        _sum: { totalAmount: true },
        orderBy: { currency: 'asc' },
      }),
      // คันที่จองเยอะสุดก่อน · เท่ากันเรียงตาม id ให้ผลคงที่
      this.prisma.booking.groupBy({
        by: ['carId'],
        where: approved,
        _count: { carId: true },
        orderBy: [{ _count: { carId: 'desc' } }, { carId: 'asc' }],
        take: TOP_CARS,
      }),
    ]);

    const byStatus: BookingStatusCountDto = {
      pending: 0,
      approved: 0,
      rejected: 0,
      cancelled: 0,
    };
    for (const row of statusRows) byStatus[row.status] = row._count._all;
    const totalBookings = Object.values(byStatus).reduce((a, b) => a + b, 0);

    const topCarIds = topRows.map((r) => r.carId);
    const [cars, carRevenueRows] = topCarIds.length
      ? await this.prisma.$transaction([
          this.prisma.car.findMany({
            where: { id: { in: topCarIds } },
            select: { id: true, brand: true, model: true, year: true },
          }),
          this.prisma.booking.groupBy({
            by: ['carId', 'currency'],
            where: { ...approved, carId: { in: topCarIds } },
            _sum: { totalAmount: true },
            orderBy: [{ carId: 'asc' }, { currency: 'asc' }],
          }),
        ])
      : [[], []];

    const carById = new Map(cars.map((c) => [c.id, c]));
    const topCars = topRows.map((row) => {
      const car = carById.get(row.carId);
      return {
        carId: row.carId,
        brand: car?.brand ?? '',
        model: car?.model ?? '',
        year: car?.year ?? 0,
        bookings: row._count.carId,
        revenue: carRevenueRows
          .filter((r) => r.carId === row.carId)
          .map((r) => money(r.currency, r._sum.totalAmount)),
      };
    });

    return {
      from: query.from ?? null,
      to: query.to ?? null,
      timezone: REPORT_TIMEZONE,
      totalBookings,
      byStatus,
      revenue: revenueRows.map((r) => money(r.currency, r._sum.totalAmount)),
      topCars,
    };
  }
}

/**
 * 2026-12-01 ถึง 2026-12-31 (เวลาไทย)
 * → [2026-12-01T00:00+07:00, 2027-01-01T00:00+07:00)  (end ไม่นับรวม = ได้ทั้งวันที่ 31)
 * ฝั่งที่ไม่ส่งมา → undefined (Prisma ข้ามเงื่อนไขนั้น)
 */
export function toRange(
  from?: string,
  to?: string,
): { start?: Date; end?: Date } {
  const start = from ? new Date(`${from}T00:00:00${REPORT_OFFSET}`) : undefined;
  const end = to
    ? new Date(new Date(`${to}T00:00:00${REPORT_OFFSET}`).getTime() + DAY_MS)
    : undefined;
  if (start && end && start >= end) {
    throw new BadRequestException('from must not be after to');
  }
  return { start, end };
}

function money(currency: string, amount: number | null): MoneyDto {
  return { currency, amount: amount ?? 0 };
}
