import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service.js';
import { bookingInclude, toResponse } from '../bookings/booking.mapper.js';
import type { PaginatedDto } from '../cars/dto/car-response.dto.js';
import { Prisma } from '../generated/prisma/client.js';
import { UserRole, type UserStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import type { ListMembersQueryDto } from './dto/list-members-query.dto.js';
import type { CreateAdminDto } from './dto/member-actions.dto.js';
import type {
  BookingStatusCountDto,
  MemberDetailDto,
  MemberDto,
} from './dto/member-response.dto.js';

// เลือกเฉพาะคอลัมน์ที่ส่งออกได้ (ไม่มี password_hash) + นับจำนวนการจอง
const memberSelect = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  role: true,
  status: true,
  createdAt: true,
  lastLoginAt: true,
  _count: { select: { bookings: true } },
} satisfies Prisma.UserSelect;

type MemberRow = Prisma.UserGetPayload<{ select: typeof memberSelect }>;

@Injectable()
export class MembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  /** รายการสมาชิก · สมัครล่าสุดก่อน */
  async findAll(query: ListMembersQueryDto): Promise<PaginatedDto<MemberDto>> {
    const { page, limit } = query;
    const where = buildWhere(query);

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        select: memberSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return { data: rows.map(toMember), meta: { page, limit, total } };
  }

  /** รายละเอียดสมาชิก + ประวัติการจอง (ใหม่สุดก่อน) */
  async findOne(id: string): Promise<MemberDetailDto> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        ...memberSelect,
        bookings: {
          include: bookingInclude,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        },
      },
    });
    if (!user) throw new NotFoundException('Member not found');

    const bookingsByStatus: BookingStatusCountDto = {
      pending: 0,
      approved: 0,
      rejected: 0,
      cancelled: 0,
    };
    // ถ้าเพิ่มสถานะใหม่ใน enum แต่ลืมเพิ่มใน BookingStatusCountDto บรรทัดนี้จะ compile ไม่ผ่าน
    for (const b of user.bookings) bookingsByStatus[b.status] += 1;

    return Object.assign(toMember(user), {
      bookingsByStatus,
      bookings: user.bookings.map(toResponse),
    });
  }

  /**
   * สร้างบัญชีแอดมินใหม่ · email ซ้ำ → 409
   * hash รหัสผ่านแบบเดียวกับตอนสมัคร → แอดมินใหม่ login ผ่าน /auth/login ได้เลย
   */
  async createAdmin(dto: CreateAdminDto): Promise<MemberDto> {
    const newUser = await this.auth.prepareNewUser(dto);
    const { id } = await this.users.create({
      ...newUser,
      role: UserRole.admin,
    });
    const row = await this.prisma.user.findUniqueOrThrow({
      where: { id },
      select: memberSelect,
    });
    return toMember(row);
  }

  /**
   * ระงับ / เปิดใช้งานสมาชิก (ไม่ลบจริง เพื่อเก็บประวัติการจองไว้)
   * ระงับแล้ว: login ไม่ได้ (403), refresh ไม่ได้ และ token ที่ถืออยู่ใช้ไม่ได้ทันที (401)
   * การจองที่มีอยู่ไม่เปลี่ยน แอดมินยังอนุมัติหรือปฏิเสธต่อได้
   */
  async updateStatus(
    actorId: string,
    id: string,
    status: UserStatus,
  ): Promise<MemberDto> {
    // เปลี่ยนสถานะตัวเองไม่ได้ → กันแอดมินระงับตัวเองจนไม่เหลือคนเข้าหลังบ้าน
    if (id === actorId) {
      throw new BadRequestException('You cannot change your own status');
    }
    try {
      const row = await this.prisma.user.update({
        where: { id },
        data: { status },
        select: memberSelect,
      });
      return toMember(row);
    } catch (error) {
      // P2025 = ไม่มีแถวให้ update
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Member not found');
      }
      throw error;
    }
  }
}

/** ค้นหา: แต่ละคำต้องเจอใน email, ชื่อ หรือเบอร์โทร อย่างใดอย่างหนึ่ง */
function buildWhere(query: ListMembersQueryDto): Prisma.UserWhereInput {
  const where: Prisma.UserWhereInput = {
    role: query.role,
    status: query.status,
  };
  if (query.search) {
    where.AND = query.search.split(' ').map((word) => ({
      OR: [
        { email: { contains: word, mode: 'insensitive' } },
        { fullName: { contains: word, mode: 'insensitive' } },
        { phone: { contains: word } },
      ],
    }));
  }
  return where;
}

function toMember(u: MemberRow): MemberDto {
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    phone: u.phone,
    role: u.role,
    status: u.status,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
    bookingCount: u._count.bookings,
  };
}

