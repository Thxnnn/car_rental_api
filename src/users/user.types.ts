import type { UserRole } from '../generated/prisma/enums.js';

/** ผู้ใช้ที่ส่งต่อในแอป · ไม่มี passwordHash จึงหลุดออกทาง response หรือ log ไม่ได้ */
export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
}

// บอก @nestjs/authentication ว่า user ในแอปนี้หน้าตาแบบไหน (@CurrentUser() จะได้ type นี้)
// refreshTokens: false → TokenService ออกแค่ access token (refresh token เราทำเองแบบไม่เก็บใน DB)
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
    refreshTokens: false;
  }
}
