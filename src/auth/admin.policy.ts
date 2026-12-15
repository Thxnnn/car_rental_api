import { Policy } from '@nestjs/authorization';
import { UserRole } from '../generated/prisma/enums.js';
import type { AuthUser } from '../users/user.types.js';

/**
 * สิทธิ์ของแอดมิน · ใช้กับ route ด้วย `@Can(AdminPolicy, 'access')`
 * role อ่านจาก user ที่โหลดจาก DB ทุก request (JwtAuth) ไม่ได้อ่านจาก token
 * → ถอด role admin แล้วมีผลทันที
 */
@Policy()
export class AdminPolicy {
  access(user: AuthUser | null): boolean {
    return user?.role === UserRole.admin;
  }
}
