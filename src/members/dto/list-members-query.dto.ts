import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { UserRole, UserStatus } from '../../generated/prisma/enums.js';

// GET /admin/members?search=&role=&status=&page=&limit=
export class ListMembersQueryDto {
  /**
   * ค้นหาจาก email / ชื่อ / เบอร์โทร (ไม่สนตัวพิมพ์เล็กใหญ่) · หลายคำ = ทุกคำต้องเจอ
   * @example somchai
   */
  @IsOptional()
  // ตัดช่องว่างหัวท้าย + ยุบช่องว่างซ้ำ · ค่าว่าง = ไม่ค้นหา
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value.trim().replace(/\s+/g, ' ') || undefined
      : value,
  )
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiProperty({ enum: UserRole, enumName: 'UserRole', required: false })
  @IsOptional()
  @IsIn(Object.values(UserRole))
  role?: UserRole;

  @ApiProperty({ enum: UserStatus, enumName: 'UserStatus', required: false })
  @IsOptional()
  @IsIn(Object.values(UserStatus))
  status?: UserStatus;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}
