import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service.js';
import type { PaginatedDto } from '../cars/dto/car-response.dto.js';
import { Prisma } from '../generated/prisma/client.js';
import { BookingStatus, CarStatus } from '../generated/prisma/enums.js';
import { PricingService } from '../pricing/pricing.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import {
  bookingInclude,
  toResponse,
  type BookingWithRelations,
} from './booking.mapper.js';
import type {
  BookingResponseDto,
  BookingWithRegistrationResponseDto,
} from './dto/booking-response.dto.js';
import type {
  CreateBookingDto,
  CreateBookingWithRegistrationDto,
} from './dto/create-booking.dto.js';
import type { ListMyBookingsQueryDto } from './dto/list-my-bookings-query.dto.js';
import type {
  QuoteBookingDto,
  QuoteResponseDto,
} from './dto/quote-booking.dto.js';

const CAR_TAKEN = 'Car is already booked for the selected time';

/** สถานะที่ "ถือรถไว้" · ตรงกับเงื่อนไขของ EXCLUDE constraint bookings_no_overlap */
const HOLDING_STATUSES = [BookingStatus.pending, BookingStatus.approved];

/** ข้อมูลการจองที่ตรวจและคิดราคาแล้ว รอแค่ userId + code */
type PreparedBooking = Omit<
  Prisma.BookingUncheckedCreateInput,
  'userId' | 'code'
>;

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
    private readonly users: UsersService,
    private readonly auth: AuthService,
  ) {}

  /** คำนวณราคา preview · ใช้เรทปัจจุบันของรถ ไม่บันทึกอะไรลง DB */
  async quote(dto: QuoteBookingDto): Promise<QuoteResponseDto> {
    const car = await this.prisma.car.findFirst({
      where: { id: dto.carId, status: CarStatus.available },
      select: {
        hourlyRate: true,
        dailyRate: true,
        currency: true,
        timezone: true,
      },
    });
    if (!car) throw new NotFoundException('Car not found');

    const { days, hours, amount } = this.pricing.calculate({
      pickupAt: new Date(dto.pickupAt),
      returnAt: new Date(dto.returnAt),
      timezone: car.timezone,
      hourlyRate: car.hourlyRate,
      dailyRate: car.dailyRate,
    });

    return {
      days,
      hours,
      currency: car.currency,
      amount,
      timezone: car.timezone,
      breakdown: { dailyRate: car.dailyRate, hourlyRate: car.hourlyRate },
    };
  }

  /** flow 1: ลูกค้าที่ login แล้วจอง → สถานะ pending รอแอดมินอนุมัติ */
  async create(userId: string, dto: CreateBookingDto): Promise<BookingResponseDto> {
    const prepared = await this.prepare(dto);
    const booking = await this.runBookingTx((tx) =>
      this.insert(tx, userId, prepared),
    );
    return toResponse(booking);
  }

  /**
   * flow 2: guest สมัคร + จองใน transaction เดียว
   * ถ้าจองไม่สำเร็จ (รถถูกจองแล้ว ฯลฯ) บัญชีก็ไม่ถูกสร้าง → สมัครซ้ำด้วย email เดิมได้
   */
  async createWithRegistration(
    dto: CreateBookingWithRegistrationDto,
  ): Promise<BookingWithRegistrationResponseDto> {
    // ตรวจทุกอย่างที่ตรวจได้ก่อน แล้วค่อยเปิด transaction ให้สั้นที่สุด
    const prepared = await this.prepare(dto);
    const newUser = await this.auth.prepareNewUser(dto.account);

    const { user, booking } = await this.runBookingTx(async (tx) => {
      // email ซ้ำ → 409 · สมัครแล้ว login ให้เลย จึงนับเป็น login ล่าสุด
      const user = await this.users.create(
        { ...newUser, lastLoginAt: new Date() },
        tx,
      );
      const booking = await this.insert(tx, user.id, prepared);
      return { user, booking };
    });

    // ออก token หลัง commit แล้วเท่านั้น
    const tokens = await this.auth.issueTokens(user.id);
    return { ...tokens, user, booking: toResponse(booking) };
  }

  /** การจองของฉัน · ใหม่สุดก่อน */
  async findMine(
    userId: string,
    query: ListMyBookingsQueryDto,
  ): Promise<PaginatedDto<BookingResponseDto>> {
    const { page, limit } = query;
    const where: Prisma.BookingWhereInput = { userId, status: query.status };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        include: bookingInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return { data: rows.map(toResponse), meta: { page, limit, total } };
  }

  /** รายละเอียดการจองของฉัน · ของคนอื่นตอบ 404 (ไม่บอกว่ามีอยู่จริง) */
  async findMineOne(userId: string, id: string): Promise<BookingResponseDto> {
    const booking = await this.prisma.booking.findFirst({
      where: { id, userId },
      include: bookingInclude,
    });
    if (!booking) throw new NotFoundException('Booking not found');
    return toResponse(booking);
  }

  /**
   * ลูกค้ายกเลิกการจองของตัวเอง: pending → cancelled
   * ใส่ทั้ง userId และ status: pending ไว้ใน WHERE ของ UPDATE (แบบเดียวกับ approve/reject)
   * → ถ้าแอดมินอนุมัติพร้อมกับที่ลูกค้ากดยกเลิก จะสำเร็จแค่ฝั่งเดียว อีกฝั่งได้ 409
   * การจองที่ cancelled ไม่ถือรถแล้ว (EXCLUDE constraint ดูแค่ pending/approved)
   * → ช่วงเวลานั้นว่างให้คนอื่นจองได้ทันที
   */
  async cancelMine(
    userId: string,
    id: string,
    reason?: string,
  ): Promise<BookingResponseDto> {
    const { count } = await this.prisma.booking.updateMany({
      where: { id, userId, status: BookingStatus.pending },
      data: {
        status: BookingStatus.cancelled,
        cancelledById: userId,
        cancelledAt: new Date(),
        cancelReason: reason ?? null,
      },
    });

    const booking = await this.prisma.booking.findFirst({
      where: { id, userId },
      include: bookingInclude,
    });
    // ไม่มี หรือเป็นของคนอื่น → 404 เหมือนกัน (ไม่บอกว่ามีอยู่จริง)
    if (!booking) throw new NotFoundException('Booking not found');
    if (count === 0) {
      throw new ConflictException(
        `Only pending bookings can be cancelled (current status: ${booking.status})`,
      );
    }
    return toResponse(booking);
  }

  /**
   * ตรวจข้อมูลและคิดราคา (ยังไม่เขียน DB)
   * รถต้องเปิดให้เช่า · เวลาถูกกฎ · รับรถในอนาคต · ประเทศปลายทางต้องเป็นประเทศที่รถไปได้
   */
  private async prepare(dto: CreateBookingDto): Promise<PreparedBooking> {
    const car = await this.prisma.car.findFirst({
      where: { id: dto.carId, status: CarStatus.available },
      select: {
        id: true,
        hourlyRate: true,
        dailyRate: true,
        currency: true,
        timezone: true,
        countries: { select: { country: { select: { id: true, code: true } } } },
      },
    });
    if (!car) throw new NotFoundException('Car not found');

    const pickupAt = new Date(dto.pickupAt);
    const returnAt = new Date(dto.returnAt);
    // คิดราคาใหม่ฝั่ง server เสมอ (ตรวจกฎเวลาไปด้วย: ขั้นต่ำ 1 ชม., ทีละ 30 นาที)
    const price = this.pricing.calculate({
      pickupAt,
      returnAt,
      timezone: car.timezone,
      hourlyRate: car.hourlyRate,
      dailyRate: car.dailyRate,
    });

    if (pickupAt.getTime() <= Date.now()) {
      throw new BadRequestException('pickupAt must be in the future');
    }

    const country = car.countries.find(
      (c) => c.country.code === dto.destinationCountry,
    )?.country;
    if (!country) {
      throw new BadRequestException(
        `This car cannot be driven in ${dto.destinationCountry}`,
      );
    }

    return {
      carId: car.id,
      destinationCountryId: country.id,
      pickupAt,
      returnAt,
      // snapshot: admin แก้เรทรถทีหลัง ราคาการจองนี้ไม่เปลี่ยน
      timezone: car.timezone,
      hourlyRate: car.hourlyRate,
      dailyRate: car.dailyRate,
      currency: car.currency,
      days: price.days,
      hours: price.hours,
      totalAmount: price.amount,
      customerNote: dto.customerNote ?? null,
    };
  }

  /** เช็คเวลาชน → ออกรหัส → insert (ต้องเรียกใน transaction) */
  private async insert(
    tx: Prisma.TransactionClient,
    userId: string,
    data: PreparedBooking,
  ): Promise<BookingWithRelations> {
    // เช็คก่อนเพื่อตอบ 409 ได้เร็ว · กรณีสองคำขอพร้อมกันจน query นี้ไม่ทันเห็น
    // EXCLUDE constraint ใน DB จะกันไว้อีกชั้น (ดู runBookingTx)
    const clash = await tx.booking.findFirst({
      where: {
        carId: data.carId,
        status: { in: HOLDING_STATUSES },
        pickupAt: { lt: data.returnAt },
        returnAt: { gt: data.pickupAt },
      },
      select: { id: true },
    });
    if (clash) throw new ConflictException(CAR_TAKEN);

    const code = await nextBookingCode(tx);
    return tx.booking.create({
      data: { ...data, userId, code },
      include: bookingInclude,
    });
  }

  /** เปิด transaction · ถ้า DB ปฏิเสธเพราะเวลาชน (EXCLUDE constraint) แปลงเป็น 409 */
  private async runBookingTx<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(fn);
    } catch (error) {
      if (isOverlapError(error)) throw new ConflictException(CAR_TAKEN);
      throw error;
    }
  }
}

/**
 * รหัสการจองถัดไป เช่น BK-2026-000001 (นับใหม่ทุกปี ตามปี UTC)
 * INSERT ... ON CONFLICT DO UPDATE เพิ่มเลขแบบ atomic และ lock แถวของปีนั้นไว้จนจบ transaction
 * → สองคำขอพร้อมกันได้เลขต่างกันเสมอ · ถ้า transaction ล้ม เลขก็ย้อนกลับ (ไม่มีเลขข้าม)
 */
export async function nextBookingCode(
  tx: Prisma.TransactionClient,
  now = new Date(),
): Promise<string> {
  const year = now.getUTCFullYear();
  const [row] = await tx.$queryRaw<{ last_value: number }[]>`
    INSERT INTO booking_counters (year, last_value) VALUES (${year}, 1)
    ON CONFLICT (year) DO UPDATE SET last_value = booking_counters.last_value + 1
    RETURNING last_value`;
  return `BK-${year}-${String(row.last_value).padStart(6, '0')}`;
}

/** Postgres 23P01 = exclusion_violation (bookings_no_overlap) */
function isOverlapError(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  const cause = (
    error.meta?.driverAdapterError as { cause?: { code?: string } } | undefined
  )?.cause;
  return cause?.code === '23P01';
}
