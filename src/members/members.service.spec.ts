import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuthService } from '../auth/auth.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import { MembersService } from './members.service.js';

const USER_ID = '7a1b0000-0000-4000-8000-000000000001';
const ADMIN_ID = '7a1b0000-0000-4000-8000-0000000000ad';

const userRow = (data: Record<string, unknown> = {}) => ({
  id: USER_ID,
  email: 'somchai@mail.com',
  fullName: 'สมชาย ใจดี',
  phone: '0812345678',
  role: 'customer',
  status: 'active',
  createdAt: new Date('2026-12-01T00:00:00Z'),
  lastLoginAt: new Date('2026-12-14T02:30:00Z'),
  _count: { bookings: 2 },
  ...data,
});

const bookingRow = (status: string, code: string) => ({
  id: `b-${code}`,
  code,
  status,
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
});

describe('MembersService', () => {
  let service: MembersService;
  const prisma = {
    user: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };

  const auth = { prepareNewUser: vi.fn() };
  const users = { create: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        MembersService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuthService, useValue: auth },
        { provide: UsersService, useValue: users },
      ],
    }).compile();
    service = moduleRef.get(MembersService);
  });

  it('list: ทุกคำต้องเจอใน email / ชื่อ / เบอร์ · ไม่ส่ง passwordHash · มี bookingCount', async () => {
    prisma.user.count.mockResolvedValue(1);
    prisma.user.findMany.mockResolvedValue([userRow()]);

    const result = await service.findAll({
      search: 'somchai 081',
      role: 'customer',
      page: 2,
      limit: 10,
    });

    const args = prisma.user.findMany.mock.calls[0][0];
    expect(args.where.role).toBe('customer');
    expect(args.where.AND).toHaveLength(2);
    expect(args.where.AND[1].OR).toContainEqual({ phone: { contains: '081' } });
    expect(args.select.passwordHash).toBeUndefined();
    expect(args.skip).toBe(10);
    expect(result.meta).toEqual({ page: 2, limit: 10, total: 1 });
    expect(result.data[0]).toMatchObject({
      email: 'somchai@mail.com',
      bookingCount: 2,
      lastLoginAt: new Date('2026-12-14T02:30:00Z'),
    });
    expect(result.data[0]).not.toHaveProperty('_count');
  });

  it('list: ไม่ใส่ search → ไม่กรองข้อความ', async () => {
    prisma.user.count.mockResolvedValue(0);
    prisma.user.findMany.mockResolvedValue([]);
    await service.findAll({ page: 1, limit: 20 });
    expect(prisma.user.findMany.mock.calls[0][0].where).toEqual({
      role: undefined,
      status: undefined,
    });
  });

  it('detail: ประวัติการจอง + นับแยกสถานะ', async () => {
    prisma.user.findUnique.mockResolvedValue(
      userRow({
        _count: { bookings: 3 },
        bookings: [
          bookingRow('approved', 'BK-2026-000003'),
          bookingRow('pending', 'BK-2026-000002'),
          bookingRow('approved', 'BK-2026-000001'),
        ],
      }),
    );

    const result = await service.findOne(USER_ID);

    expect(result.bookingsByStatus).toEqual({
      pending: 1,
      approved: 2,
      rejected: 0,
      cancelled: 0,
    });
    expect(result.bookings.map((b) => b.code)).toEqual([
      'BK-2026-000003',
      'BK-2026-000002',
      'BK-2026-000001',
    ]);
    expect(result.bookingCount).toBe(3);
  });

  it('detail: ไม่มีสมาชิกนี้ → 404', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.findOne(USER_ID)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('list: กรองตาม status ได้', async () => {
    prisma.user.count.mockResolvedValue(0);
    prisma.user.findMany.mockResolvedValue([]);
    await service.findAll({ status: 'inactive', page: 1, limit: 20 });
    expect(prisma.user.findMany.mock.calls[0][0].where.status).toBe('inactive');
  });

  it('createAdmin: hash แบบเดียวกับตอนสมัคร แล้วสร้างด้วย role admin', async () => {
    const dto = {
      email: 'admin2@mail.com',
      password: 'password123',
      fullName: 'Admin 2',
    };
    auth.prepareNewUser.mockResolvedValue({
      email: dto.email,
      passwordHash: 'hashed',
      fullName: dto.fullName,
      phone: null,
    });
    users.create.mockResolvedValue({ id: USER_ID });
    prisma.user.findUniqueOrThrow.mockResolvedValue(
      userRow({ role: 'admin', lastLoginAt: null, _count: { bookings: 0 } }),
    );

    const result = await service.createAdmin(dto);

    expect(auth.prepareNewUser).toHaveBeenCalledWith(dto);
    expect(users.create).toHaveBeenCalledWith(
      expect.objectContaining({ passwordHash: 'hashed', role: 'admin' }),
    );
    expect(result).toMatchObject({
      role: 'admin',
      status: 'active',
      lastLoginAt: null,
      bookingCount: 0,
    });
    // แอดมินสร้างให้ ≠ เจ้าของบัญชี login
    expect(users.create.mock.calls[0][0]).not.toHaveProperty('lastLoginAt');
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('createAdmin: email ซ้ำ → 409 จาก UsersService', async () => {
    auth.prepareNewUser.mockResolvedValue({
      email: 'a@mail.com',
      passwordHash: 'h',
      fullName: 'A',
      phone: null,
    });
    users.create.mockRejectedValue(
      new ConflictException('Email is already registered'),
    );
    await expect(
      service.createAdmin({
        email: 'a@mail.com',
        password: 'password123',
        fullName: 'A',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('updateStatus: ระงับสมาชิก → คืนข้อมูลพร้อม status ใหม่', async () => {
    prisma.user.update.mockResolvedValue(userRow({ status: 'inactive' }));

    const result = await service.updateStatus(ADMIN_ID, USER_ID, 'inactive');

    expect(prisma.user.update.mock.calls[0][0]).toMatchObject({
      where: { id: USER_ID },
      data: { status: 'inactive' },
    });
    expect(result.status).toBe('inactive');
  });

  it('updateStatus: เปลี่ยนสถานะตัวเองไม่ได้ → 400 และไม่แตะ DB', async () => {
    await expect(
      service.updateStatus(ADMIN_ID, ADMIN_ID, 'inactive'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('updateStatus: ไม่มีสมาชิกนี้ → 404', async () => {
    prisma.user.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('not found', {
        code: 'P2025',
        clientVersion: 'test',
      }),
    );
    await expect(
      service.updateStatus(ADMIN_ID, USER_ID, 'inactive'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
