import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { UsersService } from '../users/users.service.js';
import type { AuthUser } from '../users/user.types.js';

/**
 * อ่าน `Authorization: Bearer <accessToken>` ทุก request
 * โหลด user จาก DB ทุกครั้ง (ไม่เชื่อ role ใน token) → เปลี่ยน role, ลบ หรือระงับ user มีผลทันที
 */
@Injectable()
export class JwtAuth extends JwtBearerProvider<AuthUser> {
  constructor(
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super(); // ตรวจด้วย accessToken options ใน AuthenticationModule
    registry.registerProvider(this);
  }

  protected validate({ sub }: JwtClaims) {
    return sub ? this.users.findActiveById(sub) : null;
  }
}
