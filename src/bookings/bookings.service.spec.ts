import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuthService } from '../auth/auth.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PricingService } from '../pricing/pricing.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import { BookingsService, nextBookingCode } from './bookings.service.js';

const CAR_ID = '5eed0000-0000-4000-8000-000000000001';
const USER_ID = '7a1b0000-0000-4000-8000-000000000001';

const car = {
  id: CAR_ID,
  hourlyRate: 10_000,
  dailyRate: 150_000,
  currency: 'THB',
  timezone: 'Asia/Bangkok',
  countries: [
    { country: { id: 5, code: 'TH' } },
    { country: { id: 6, code: 'LA' } },
  ],
};

const bookingDto = {
  carId: CAR_ID,
  pickupAt: '2030-12-20T10:00:00+07:00',
  returnAt: '2030-12-21T11:00:00+07:00',
  destinationCountry: 'LA',
  customerNote: 'ขอเบาะเด็ก',
};

/** แถวที่ tx.booking.create คืน (ตาม data ที่ส่งเข้าไป) */
const fakeRow = (data: Record<string, unknown>) => ({
  id: 'b0000000-0000-4000-8000-000000000001',
  status: 'pending',
  rejectReason: null,
  approvedAt: null,
  createdAt: new Date('2026-12-13T00:00:00Z'),
  car: { id: CAR_ID, brand: 'Toyota', model: 'Yaris Ativ', year: 2024 },
  destinationCountry: { code: 'LA' },
  ...data,
});

describe('BookingsService', () => {
  let service: BookingsService;
  const tx = {
    booking: { findFirst: vi.fn(), create: vi.fn() },
    $queryRaw: vi.fn(),
  };
  const prisma = {
    car: { findFirst: vi.fn() },
    booking: { findFirst: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const users = { create: vi.fn() };
  const auth = { prepareNewUser: vi.fn(), issueTokens: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    tx.booking.findFirst.mockResolvedValue(null);
    tx.booking.create.mockImplementation(({ data }) => fakeRow(data));
    tx.$queryRaw.mockResolvedValue([{ last_value: 7 }]);

    const moduleRef = await Test.createTestingModule({
      providers: [
        BookingsService,
        PricingService,
        { provide: PrismaService, useValue: prisma },
        { provide: UsersService, useValue: users },
        { provide: AuthService, useValue: auth },
      ],
    }).compile();
    service = moduleRef.get(BookingsService);
  });

  describe('quote', () => {
    it('prices with the car rates and returns the API.md shape', async () => {
      prisma.car.findFirst.mockResolvedValue(car);

      const quote = await service.quote({
        carId: CAR_ID,
        pickupAt: '2026-12-20T10:00:00+07:00',
        returnAt: '2026-12-21T11:00:00+07:00',
      });

      expect(prisma.car.findFirst.mock.calls[0][0].where).toEqual({
        id: CAR_ID,
        status: 'available',
      });
      expect(quote).toEqual({
        days: 1,
        hours: 1,
        currency: 'THB',
        amount: 160_000,
        timezone: 'Asia/Bangkok',
        breakdown: { dailyRate: 150_000, hourlyRate: 10_000 },
      });
    });

    it('throws 404 when the car is missing or inactive', async () => {
      prisma.car.findFirst.mockResolvedValue(null);

      await expect(
        service.quote({
          carId: CAR_ID,
          pickupAt: '2026-12-20T10:00:00+07:00',
          returnAt: '2026-12-20T12:00:00+07:00',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('create', () => {
    it('stores a pending booking with server-side price snapshot and a code', async () => {
      prisma.car.findFirst.mockResolvedValue(car);

      const booking = await service.create(USER_ID, bookingDto);

      const { data } = tx.booking.create.mock.calls[0][0];
      expect(data).toMatchObject({
        userId: USER_ID,
        carId: CAR_ID,
        destinationCountryId: 6,
        timezone: 'Asia/Bangkok',
        hourlyRate: 10_000,
        dailyRate: 150_000,
        currency: 'THB',
        days: 1,
        hours: 1,
        totalAmount: 160_000,
        customerNote: 'ขอเบาะเด็ก',
      });
      expect(data.code).toMatch(/^BK-\d{4}-000007$/);
      expect(booking).toMatchObject({
        status: 'pending',
        destinationCountry: 'LA',
        totalAmount: 160_000,
        breakdown: { dailyRate: 150_000, hourlyRate: 10_000 },
      });
    });

    it('throws 404 for a missing or inactive car', async () => {
      prisma.car.findFirst.mockResolvedValue(null);
      await expect(service.create(USER_ID, bookingDto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('rejects a pickup time in the past', async () => {
      prisma.car.findFirst.mockResolvedValue(car);
      await expect(
        service.create(USER_ID, {
          ...bookingDto,
          pickupAt: '2020-01-01T10:00:00+07:00',
          returnAt: '2020-01-01T12:00:00+07:00',
        }),
      ).rejects.toThrow('pickupAt must be in the future');
    });

    it('rejects a destination the car cannot be driven in', async () => {
      prisma.car.findFirst.mockResolvedValue(car);
      await expect(
        service.create(USER_ID, { ...bookingDto, destinationCountry: 'MY' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('throws 409 when an active booking overlaps', async () => {
      prisma.car.findFirst.mockResolvedValue(car);
      tx.booking.findFirst.mockResolvedValue({ id: 'other' });

      await expect(service.create(USER_ID, bookingDto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      // ชนกับเฉพาะ pending/approved ที่ช่วงเวลาซ้อนกัน
      expect(tx.booking.findFirst.mock.calls[0][0].where).toEqual({
        carId: CAR_ID,
        status: { in: ['pending', 'approved'] },
        pickupAt: { lt: new Date('2030-12-21T04:00:00Z') },
        returnAt: { gt: new Date('2030-12-20T03:00:00Z') },
      });
      expect(tx.booking.create).not.toHaveBeenCalled();
    });

    it('maps the DB exclusion constraint (concurrent request) to 409', async () => {
      prisma.car.findFirst.mockResolvedValue(car);
      tx.booking.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('conflict', {
          code: 'P2039',
          clientVersion: 'test',
          meta: { driverAdapterError: { cause: { code: '23P01' } } },
        }),
      );

      await expect(service.create(USER_ID, bookingDto)).rejects.toThrow(
        'Car is already booked for the selected time',
      );
    });
  });

  describe('createWithRegistration', () => {
    it('creates the user and booking in one transaction, then issues tokens', async () => {
      prisma.car.findFirst.mockResolvedValue(car);
      const newUser = { email: 'a@b.co', passwordHash: 'h', fullName: 'A', phone: null };
      const user = { id: USER_ID, email: 'a@b.co', fullName: 'A', phone: null, role: 'customer' };
      auth.prepareNewUser.mockResolvedValue(newUser);
      users.create.mockResolvedValue(user);
      auth.issueTokens.mockResolvedValue({ accessToken: 'a', expiresIn: 900, refreshToken: 'r' });

      const account = { email: 'a@b.co', password: 'password1', fullName: 'A' };
      const result = await service.createWithRegistration({ ...bookingDto, account });

      expect(users.create).toHaveBeenCalledWith(
        { ...newUser, lastLoginAt: expect.any(Date) },
        tx,
      );
      expect(tx.booking.create.mock.calls[0][0].data.userId).toBe(USER_ID);
      expect(result).toMatchObject({
        accessToken: 'a',
        refreshToken: 'r',
        user,
        booking: { status: 'pending' },
      });
    });

    it('issues no tokens when the booking fails', async () => {
      prisma.car.findFirst.mockResolvedValue(car);
      auth.prepareNewUser.mockResolvedValue({});
      users.create.mockResolvedValue({ id: USER_ID });
      tx.booking.findFirst.mockResolvedValue({ id: 'other' });

      await expect(
        service.createWithRegistration({
          ...bookingDto,
          account: { email: 'a@b.co', password: 'password1', fullName: 'A' },
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(auth.issueTokens).not.toHaveBeenCalled();
    });
  });

  describe('findMineOne', () => {
    it('only looks up bookings owned by the user (404 otherwise)', async () => {
      prisma.booking.findFirst.mockResolvedValue(null);

      await expect(service.findMineOne(USER_ID, 'x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.booking.findFirst.mock.calls[0][0].where).toEqual({
        id: 'x',
        userId: USER_ID,
      });
    });
  });

  describe('cancelMine', () => {
    const BOOKING_ID = 'b0000000-0000-4000-8000-000000000001';

    it('cancels my pending booking and records who, when and why', async () => {
      prisma.booking.updateMany.mockResolvedValue({ count: 1 });
      prisma.booking.findFirst.mockResolvedValue(
        fakeRow({ status: 'cancelled', cancelReason: 'เปลี่ยนแผน' }),
      );

      const result = await service.cancelMine(USER_ID, BOOKING_ID, 'เปลี่ยนแผน');

      const args = prisma.booking.updateMany.mock.calls[0][0];
      // เงื่อนไขอยู่ใน WHERE ของ UPDATE: ต้องเป็นของฉัน และยัง pending
      expect(args.where).toEqual({
        id: BOOKING_ID,
        userId: USER_ID,
        status: 'pending',
      });
      expect(args.data).toMatchObject({
        status: 'cancelled',
        cancelledById: USER_ID,
        cancelReason: 'เปลี่ยนแผน',
      });
      expect(args.data.cancelledAt).toBeInstanceOf(Date);
      expect(result.status).toBe('cancelled');
    });

    it('no reason → stores null', async () => {
      prisma.booking.updateMany.mockResolvedValue({ count: 1 });
      prisma.booking.findFirst.mockResolvedValue(fakeRow({ status: 'cancelled' }));

      await service.cancelMine(USER_ID, BOOKING_ID);

      expect(prisma.booking.updateMany.mock.calls[0][0].data.cancelReason).toBeNull();
    });

    it('booking that is no longer pending → 409 with current status', async () => {
      prisma.booking.updateMany.mockResolvedValue({ count: 0 });
      prisma.booking.findFirst.mockResolvedValue(fakeRow({ status: 'approved' }));

      const error = await service
        .cancelMine(USER_ID, BOOKING_ID)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).message).toContain('approved');
    });

    it('someone else\'s or missing booking → 404', async () => {
      prisma.booking.updateMany.mockResolvedValue({ count: 0 });
      prisma.booking.findFirst.mockResolvedValue(null);

      await expect(
        service.cancelMine(USER_ID, BOOKING_ID),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});

describe('nextBookingCode', () => {
  it('formats the counter as BK-<year>-<6 digits>', async () => {
    const tx = { $queryRaw: vi.fn().mockResolvedValue([{ last_value: 42 }]) };
    const code = await nextBookingCode(
      tx as unknown as Prisma.TransactionClient,
      new Date('2027-03-01T00:00:00Z'),
    );
    expect(code).toBe('BK-2027-000042');
  });
});
