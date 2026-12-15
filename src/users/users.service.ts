import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { UserStatus, type UserRole } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from './user.types.js';

// เลือกเฉพาะคอลัมน์ที่ส่งต่อได้ (ไม่มี password_hash)
const publicFields = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  role: true,
} satisfies Prisma.UserSelect;

export interface NewUser {
  email: string;
  passwordHash: string;
  fullName: string;
  phone?: string | null;
  /** ไม่ใส่ = customer (ค่าเริ่มต้นของ DB) */
  role?: UserRole;
  /** ใส่ตอนสมัครเอง (สมัครแล้ว login ให้เลย) · แอดมินสร้างให้ = ไม่ใส่ */
  lastLoginAt?: Date;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * หา user ที่ยังใช้งานได้ (status = active) · ถูกระงับ = ได้ null เหมือนไม่มี user
   * JwtAuth เรียกทุก request → ระงับแล้ว token เดิมใช้ไม่ได้ทันที (401) ไม่ต้องรอหมดอายุ
   */
  findActiveById(id: string): Promise<AuthUser | null> {
    return this.prisma.user.findUnique({
      where: { id, status: UserStatus.active },
      select: publicFields,
    });
  }

  /** ใช้ตอน login เท่านั้น · passwordHash ไม่ออกไปนอก AuthService */
  async findCredentials(
    email: string,
  ): Promise<{
    user: AuthUser;
    passwordHash: string;
    status: UserStatus;
  } | null> {
    const row = await this.prisma.user.findUnique({
      where: { email },
      select: { ...publicFields, passwordHash: true, status: true },
    });
    if (!row) return null;
    const { passwordHash, status, ...user } = row;
    return { user, passwordHash, status };
  }

  /**
   * สร้าง user · email ซ้ำ → 409
   * insert เลยแล้วจับ unique error แทนการเช็กก่อน (เช็กก่อนแล้วค่อย insert จะชนกันได้ถ้าสมัครพร้อมกัน)
   * รับ tx ได้ เพื่อใช้ใน transaction เดียวกับการจอง (flow สมัคร + จอง)
   */
  async create(
    data: NewUser,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<AuthUser> {
    try {
      return await tx.user.create({ data, select: publicFields });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }

  /**
   * บันทึกเวลา login สำเร็จ · ส่ง passwordHash มาด้วยเมื่อต้อง rehash (รวมเป็น UPDATE เดียว)
   * refresh ไม่เรียกตรงนี้ → lastLoginAt = เวลาที่ใส่รหัสผ่านครั้งล่าสุดจริง ๆ
   */
  async recordLogin(id: string, passwordHash?: string): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { lastLoginAt: new Date(), passwordHash },
    });
  }
}
