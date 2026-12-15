import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { RegisterDto } from '../../auth/dto/auth.dto.js';
import { UserStatus } from '../../generated/prisma/enums.js';

// POST /admin/members → สร้างบัญชีแอดมินใหม่
// field และกฎเหมือนตอนสมัครสมาชิก (email ตัวเล็ก, รหัสผ่าน 8–128 ตัว)
// role เป็น admin เสมอ · ส่ง role มาใน body ก็ถูกตัดทิ้ง (whitelist)
export class CreateAdminDto extends RegisterDto {}

// PATCH /admin/members/:id/status
export class UpdateMemberStatusDto {
  /** inactive = ระงับ · active = เปิดใช้งานอีกครั้ง */
  @ApiProperty({
    enum: UserStatus,
    enumName: 'UserStatus',
    example: 'inactive',
  })
  @IsIn(Object.values(UserStatus))
  status: UserStatus;
}
