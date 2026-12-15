import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsJWT,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UserRole } from '../../generated/prisma/enums.js';
import type { AuthUser } from '../../users/user.types.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
// email เก็บเป็นตัวเล็กเสมอ → login ด้วย Oil@Example.com ก็เจอ
const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class RegisterDto {
  /** @example oil@example.com */
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(254)
  email: string;

  // กฎความยาวรหัสผ่านตรวจตอนสมัครเท่านั้น (login ไม่ตรวจ เผื่อเปลี่ยนกฎทีหลัง)
  /** @example password123 */
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;

  /** @example Thanwarat */
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  fullName: string;

  /** @example 0812345678 */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Matches(/^\+?[0-9\s-]{6,20}$/, { message: 'phone must be a valid phone number' })
  phone?: string;
}

export class LoginDto {
  /** @example oil@example.com */
  @Transform(normalizeEmail)
  @IsString()
  @MinLength(1)
  email: string;

  /** @example password123 */
  @IsString()
  @MinLength(1)
  password: string;
}

export class RefreshDto {
  @IsJWT()
  refreshToken: string;
}

/** ข้อมูลผู้ใช้ที่ส่งออก (ไม่มี passwordHash) */
export class AuthUserDto implements AuthUser {
  id: string;
  /** @example oil@example.com */
  email: string;
  /** @example Thanwarat */
  fullName: string;
  /** @example 0812345678 */
  phone: string | null;
  @ApiProperty({ enum: UserRole, enumName: 'UserRole', example: 'customer' })
  role: UserRole;
}

/** token ที่ออกให้ (ใช้เป็น type ภายในแอป) */
export interface Tokens {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
}

export class TokensDto implements Tokens {
  /** ใส่ใน header `Authorization: Bearer <accessToken>` */
  accessToken: string;
  /**
   * วินาทีจนกว่า access token หมดอายุ
   * @example 900
   */
  expiresIn: number;
  /** ใช้กับ POST /auth/refresh (อายุ 7 วัน) */
  refreshToken: string;
}

export class AuthResponseDto extends TokensDto {
  user: AuthUserDto;
}
