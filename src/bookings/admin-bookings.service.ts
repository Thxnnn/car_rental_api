import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PaginatedDto } from '../cars/dto/car-response.dto.js';
import type { Prisma } from '../generated/prisma/client.js';
import { BookingStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { adminBookingInclude, toAdminResponse } from './booking.mapper.js';
import type { ListAdminBookingsQueryDto } from './dto/admin-booking.dto.js';
import type { AdminBookingResponseDto } from './dto/booking-response.dto.js';

const NOT_FOUND = 'Booking not found';

@Injectable()
export class AdminBookingsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * รายการการจองทั้งหมด (ของทุกคน)
   * status=pending = คิวรออนุมัติ → เรียงเก่าสุดก่อน (มาก่อนได้ก่อน)
   * อย่างอื่น → ใหม่สุดก่อน
   */
  async findAll(
    query: ListAdminBookingsQueryDto,
  ): Promise<PaginatedDto<AdminBookingResponseDto>> {
    const { page, limit, status } = query;
    const where = buildWhere(query);
    const direction = status === BookingStatus.pending ? 'asc' : 'desc';

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        include: adminBookingInclude,
        orderBy: [{ createdAt: direction }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return { data: rows.map(toAdminResponse), meta: { page, limit, total } };
  }

  async findOne(id: string): Promise<AdminBookingResponseDto> {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: adminBookingInclude,
    });
    if (!booking) throw new NotFoundException(NOT_FOUND);
    return toAdminResponse(booking);
  }

  /** อนุมัติ: pending → approved · บันทึกว่าแอดมินคนไหนอนุมัติ เมื่อไร */
  approve(adminId: string, id: string): Promise<AdminBookingResponseDto> {
    return this.decide(id, 'approve', {
      status: BookingStatus.approved,
      approvedById: adminId,
      approvedAt: new Date(),
    });
  }

  /**
   * ปฏิเสธ: pending → rejected พร้อมเหตุผล
   * การจองที่ rejected ไม่ถือรถแล้ว (EXCLUDE constraint ดูแค่ pending/approved)
   * → ช่วงเวลานั้นว่างให้คนอื่นจองได้ทันที
   */
  reject(id: string, reason: string): Promise<AdminBookingResponseDto> {
    return this.decide(id, 'reject', {
      status: BookingStatus.rejected,
      rejectReason: reason,
    });
  }

  /**
   * เปลี่ยนสถานะเฉพาะการจองที่ยัง pending อยู่
   * ใส่ status: pending ไว้ใน WHERE ของ UPDATE เลย (ไม่ใช่อ่านมาเช็คก่อนแล้วค่อยเขียน)
   * → แอดมินสองคนกดพร้อมกัน (คนหนึ่งอนุมัติ อีกคนปฏิเสธ) จะสำเร็จแค่คนเดียว อีกคนได้ 409
   */
  private async decide(
    id: string,
    action: 'approve' | 'reject',
    data: Prisma.BookingUncheckedUpdateManyInput,
  ): Promise<AdminBookingResponseDto> {
    const { count } = await this.prisma.booking.updateMany({
      where: { id, status: BookingStatus.pending },
      data,
    });

    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: adminBookingInclude,
    });
    if (!booking) throw new NotFoundException(NOT_FOUND);
    if (count === 0) {
      throw new ConflictException(
        `Only pending bookings can be ${action === 'approve' ? 'approved' : 'rejected'} (current status: ${booking.status})`,
      );
    }
    return toAdminResponse(booking);
  }
}

function buildWhere(query: ListAdminBookingsQueryDto): Prisma.BookingWhereInput {
  const where: Prisma.BookingWhereInput = { status: query.status };

  if (query.country) where.destinationCountry = { code: query.country };
  if (query.carId) where.carId = query.carId;

  // ช่วงเช่าทับกับ from–to: เริ่มก่อน to และคืนหลัง from
  const from = query.from ? new Date(query.from) : undefined;
  const to = query.to ? new Date(query.to) : undefined;
  if (from && to && from >= to) {
    throw new BadRequestException('from must be before to');
  }
  if (to) where.pickupAt = { lt: to };
  if (from) where.returnAt = { gt: from };

  // แยกเป็นคำ ทุกคำต้องเจออย่างน้อยหนึ่งฟิลด์ · insensitive = ไม่สนตัวพิมพ์เล็กใหญ่
  if (query.search) {
    where.AND = query.search.split(' ').map((word) => {
      const text = { contains: word, mode: 'insensitive' } as const;
      const OR: Prisma.BookingWhereInput[] = [
        { code: text },
        { user: { fullName: text } },
        { user: { email: text } },
        { car: { brand: text } },
        { car: { model: text } },
      ];
      // year เป็นตัวเลข ใช้ contains ไม่ได้ → เทียบตรง ๆ เมื่อพิมพ์เลข 4 หลัก
      if (/^\d{4}$/.test(word)) OR.push({ car: { year: Number(word) } });
      return { OR };
    });
  }

  return where;
}
