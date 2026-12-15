import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AdminPolicy } from '../auth/admin.policy.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from '../users/user.types.js';
import { AdminBookingsService } from './admin-bookings.service.js';

const BOOKING_ID = 'b0000000-0000-4000-8000-000000000001';
const ADMIN_ID = 'ad000000-0000-4000-8000-000000000001';

const row = (data: Record<string, unknown> = {}) => ({
  id: BOOKING_ID,
  code: 'BK-2026-000001',
  status: 'pending',
  pickupAt: new Date('2030-12-20T03:00:00Z'),
  returnAt: new Date('2030-12-21T04:00:00Z'),
  timezone: 'Asia/Bangkok',
  hourlyRate: 10_000,
  dailyRate: 150_000,
  currency: 'THB',
  days: 1,
  hours: 1,
  totalAmount: 160_000,
  customerNote: null,
  rejectReason: null,
  approvedAt: null,
  createdAt: new Date('2026-12-13T00:00:00Z'),
  car: { id: 'c1', brand: 'Toyota', model: 'Yaris Ativ', year: 2024 },
  destinationCountry: { code: 'TH' },
  user: { id: 'u1', email: 'a@b.c', fullName: 'A', phone: null },
  ...data,
});

describe('AdminBookingsService', () => {
  let service: AdminBookingsService;
  const prisma = {
    booking: {
      updateMany: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AdminBookingsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(AdminBookingsService);
  });

  it('approve: อัปเดตเฉพาะ pending · บันทึกผู้อนุมัติ · ตอบข้อมูลผู้จองด้วย', async () => {
    prisma.booking.updateMany.mockResolvedValue({ count: 1 });
    prisma.booking.findUnique.mockResolvedValue(
      row({ status: 'approved', approvedAt: new Date() }),
    );

    const result = await service.approve(ADMIN_ID, BOOKING_ID);

    const call = prisma.booking.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({ id: BOOKING_ID, status: 'pending' });
    expect(call.data).toMatchObject({ status: 'approved', approvedById: ADMIN_ID });
    expect(call.data.approvedAt).toBeInstanceOf(Date);
    expect(result.status).toBe('approved');
    expect(result.customer.email).toBe('a@b.c');
    expect(result).not.toHaveProperty('user');
  });

  it('reject: เก็บเหตุผล', async () => {
    prisma.booking.updateMany.mockResolvedValue({ count: 1 });
    prisma.booking.findUnique.mockResolvedValue(
      row({ status: 'rejected', rejectReason: 'รถไม่ว่าง' }),
    );

    const result = await service.reject(BOOKING_ID, 'รถไม่ว่าง');

    expect(prisma.booking.updateMany.mock.calls[0][0]).toEqual({
      where: { id: BOOKING_ID, status: 'pending' },
      data: { status: 'rejected', rejectReason: 'รถไม่ว่าง' },
    });
    expect(result.rejectReason).toBe('รถไม่ว่าง');
  });

  it('ไม่มีการจองนี้ → 404', async () => {
    prisma.booking.updateMany.mockResolvedValue({ count: 0 });
    prisma.booking.findUnique.mockResolvedValue(null);
    await expect(service.approve(ADMIN_ID, BOOKING_ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('ไม่ได้ pending แล้ว (เช่นอนุมัติไปแล้ว) → 409 บอกสถานะปัจจุบัน', async () => {
    prisma.booking.updateMany.mockResolvedValue({ count: 0 });
    prisma.booking.findUnique.mockResolvedValue(row({ status: 'approved' }));
    await expect(service.reject(BOOKING_ID, 'x')).rejects.toThrow(
      new ConflictException(
        'Only pending bookings can be rejected (current status: approved)',
      ),
    );
  });

  it('คิว pending เรียงเก่าสุดก่อน · สถานะอื่นใหม่สุดก่อน', async () => {
    prisma.booking.count.mockResolvedValue(0);
    prisma.booking.findMany.mockResolvedValue([]);

    await service.findAll({ status: 'pending', page: 1, limit: 20 });
    await service.findAll({ page: 2, limit: 10 });

    const [first, second] = prisma.booking.findMany.mock.calls.map((c) => c[0]);
    expect(first.orderBy[0]).toEqual({ createdAt: 'asc' });
    expect(first.where).toEqual({ status: 'pending' });
    expect(second.orderBy[0]).toEqual({ createdAt: 'desc' });
    expect(second.skip).toBe(10);
  });

  it('search: ทุกคำต้องเจอในรหัส / ชื่อ / อีเมล / ยี่ห้อ / รุ่น / ปี (ไม่สนตัวพิมพ์)', async () => {
    prisma.booking.count.mockResolvedValue(0);
    prisma.booking.findMany.mockResolvedValue([]);

    await service.findAll({ search: 'Somchai 2024', page: 1, limit: 20 });

    const text = (word: string) => {
      const t = { contains: word, mode: 'insensitive' };
      return [
        { code: t },
        { user: { fullName: t } },
        { user: { email: t } },
        { car: { brand: t } },
        { car: { model: t } },
      ];
    };
    const where = prisma.booking.findMany.mock.calls[0][0].where;
    expect(where.AND).toEqual([
      { OR: text('Somchai') },
      { OR: [...text('2024'), { car: { year: 2024 } }] },
    ]);
    expect(prisma.booking.count.mock.calls[0][0].where).toEqual(where);
  });

  it('filter: ประเทศ / รถ / ช่วงเวลาที่ทับกัน', async () => {
    prisma.booking.count.mockResolvedValue(0);
    prisma.booking.findMany.mockResolvedValue([]);

    await service.findAll({
      status: 'approved',
      country: 'TH',
      carId: 'c1',
      from: '2026-12-01T00:00:00Z',
      to: '2026-12-31T00:00:00Z',
      page: 1,
      limit: 20,
    });

    expect(prisma.booking.findMany.mock.calls[0][0].where).toEqual({
      status: 'approved',
      destinationCountry: { code: 'TH' },
      carId: 'c1',
      pickupAt: { lt: new Date('2026-12-31T00:00:00Z') },
      returnAt: { gt: new Date('2026-12-01T00:00:00Z') },
    });
  });

  it('from ไม่อยู่ก่อน to → 400', async () => {
    await expect(
      service.findAll({
        from: '2026-12-31T00:00:00Z',
        to: '2026-12-01T00:00:00Z',
        page: 1,
        limit: 20,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.booking.findMany).not.toHaveBeenCalled();
  });
});

describe('AdminPolicy', () => {
  const policy = new AdminPolicy();
  const user = (role: AuthUser['role']): AuthUser => ({
    id: 'u',
    email: 'e',
    fullName: 'f',
    phone: null,
    role,
  });

  it('admin ผ่าน · customer และ guest ไม่ผ่าน', () => {
    expect(policy.access(user('admin'))).toBe(true);
    expect(policy.access(user('customer'))).toBe(false);
    expect(policy.access(null)).toBe(false);
  });
});
