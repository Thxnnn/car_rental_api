import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { ReportsService, toRange } from './reports.service.js';

describe('toRange', () => {
  it('ตีความเป็นเวลาไทย · to นับรวมทั้งวัน', () => {
    const { start, end } = toRange('2026-12-01', '2026-12-31');
    expect(start!.toISOString()).toBe('2026-11-30T17:00:00.000Z'); // 1 ธ.ค. 00:00 ไทย
    expect(end!.toISOString()).toBe('2026-12-31T17:00:00.000Z'); // 1 ม.ค. 00:00 ไทย (ไม่นับรวม)
  });

  it('วันเดียวกันได้ (ทั้งวัน)', () => {
    const { start, end } = toRange('2026-12-15', '2026-12-15');
    expect(end!.getTime() - start!.getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it('from หลัง to → 400', () => {
    expect(() => toRange('2026-12-31', '2026-12-01')).toThrow(BadRequestException);
  });

  it('ไม่ส่งฝั่งไหน ฝั่งนั้นเปิด', () => {
    expect(toRange()).toEqual({ start: undefined, end: undefined });
    expect(toRange('2026-12-01').end).toBeUndefined();
    expect(toRange(undefined, '2026-12-31').start).toBeUndefined();
  });
});

describe('ReportsService.summary', () => {
  let service: ReportsService;
  const prisma = {
    booking: { groupBy: vi.fn() },
    car: { findMany: vi.fn() },
    $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [ReportsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(ReportsService);
  });

  it('นับตามวันรับรถ · รายได้และ topCars เฉพาะ approved · สถานะที่ไม่มีเป็น 0', async () => {
    prisma.booking.groupBy
      .mockResolvedValueOnce([
        { status: 'approved', _count: { _all: 3 } },
        { status: 'pending', _count: { _all: 2 } },
      ])
      .mockResolvedValueOnce([{ currency: 'THB', _sum: { totalAmount: 450_000 } }])
      .mockResolvedValueOnce([
        { carId: 'car-b', _count: { carId: 2 } },
        { carId: 'car-a', _count: { carId: 1 } },
      ])
      .mockResolvedValueOnce([
        { carId: 'car-a', currency: 'THB', _sum: { totalAmount: 150_000 } },
        { carId: 'car-b', currency: 'THB', _sum: { totalAmount: 300_000 } },
      ]);
    prisma.car.findMany.mockResolvedValue([
      { id: 'car-a', brand: 'Toyota', model: 'Yaris', year: 2024 },
      { id: 'car-b', brand: 'Honda', model: 'City', year: 2023 },
    ]);

    const result = await service.summary({ from: '2026-12-01', to: '2026-12-31' });

    const [statusArgs, revenueArgs, topArgs] = prisma.booking.groupBy.mock.calls.map(
      (c) => c[0],
    );
    expect(statusArgs.where).toEqual({
      pickupAt: {
        gte: new Date('2026-11-30T17:00:00Z'),
        lt: new Date('2026-12-31T17:00:00Z'),
      },
    });
    expect(revenueArgs.where.status).toBe('approved');
    expect(topArgs.where.status).toBe('approved');
    expect(topArgs.take).toBe(5);

    expect(result).toMatchObject({
      timezone: 'Asia/Bangkok',
      totalBookings: 5,
      byStatus: { pending: 2, approved: 3, rejected: 0, cancelled: 0 },
      revenue: [{ currency: 'THB', amount: 450_000 }],
    });
    // ลำดับตามจำนวนการจอง (ไม่ใช่ลำดับที่ DB คืนรถมา)
    expect(result.topCars).toEqual([
      { carId: 'car-b', brand: 'Honda', model: 'City', year: 2023, bookings: 2, revenue: [{ currency: 'THB', amount: 300_000 }] },
      { carId: 'car-a', brand: 'Toyota', model: 'Yaris', year: 2024, bookings: 1, revenue: [{ currency: 'THB', amount: 150_000 }] },
    ]);
  });

  it('ไม่ส่ง from / to → ไม่กรอง (ทั้งหมด) · from/to ใน response เป็น null', async () => {
    prisma.booking.groupBy.mockResolvedValue([]);
    const result = await service.summary({});
    expect(prisma.booking.groupBy.mock.calls[0][0].where).toEqual({});
    expect(prisma.booking.groupBy.mock.calls[1][0].where).toEqual({ status: 'approved' });
    expect(result).toMatchObject({ from: null, to: null });
  });

  it('ส่งแค่ from → กรองเฉพาะวันเริ่ม', async () => {
    prisma.booking.groupBy.mockResolvedValue([]);
    await service.summary({ from: '2026-12-01' });
    expect(prisma.booking.groupBy.mock.calls[0][0].where).toEqual({
      pickupAt: { gte: new Date('2026-11-30T17:00:00Z'), lt: undefined },
    });
  });

  it('ไม่มีการจองในช่วง → ศูนย์ทั้งหมด ไม่ query รถ', async () => {
    prisma.booking.groupBy.mockResolvedValue([]);
    const result = await service.summary({ from: '2026-12-01', to: '2026-12-31' });
    expect(result.totalBookings).toBe(0);
    expect(result.revenue).toEqual([]);
    expect(result.topCars).toEqual([]);
    expect(prisma.car.findMany).not.toHaveBeenCalled();
  });
});
