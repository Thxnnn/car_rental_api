import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Transmission } from '../../generated/prisma/enums.js';

// name = เรียงตามยี่ห้อ แล้วตามรุ่น (ค่าเริ่มต้น)
export const CAR_SORT_FIELDS = ['name', 'dailyRate', 'createdAt'] as const;
export type CarSortField = (typeof CAR_SORT_FIELDS)[number];

// query string มาเป็น string ทั้งหมด → @Type(() => Number) แปลงเป็นตัวเลขก่อน validate
export class ListCarsQueryDto {
  @IsOptional()
  // ตัดช่องว่างหัวท้าย + ยุบช่องว่างซ้ำเหลือช่องเดียว · ค่าว่าง = ไม่ค้นหา
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim().replace(/\s+/g, ' ') || undefined
      : value,
  )
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z]{2}$/, { message: 'country must be a 2-letter ISO code' })
  country?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  seats?: number;

  @IsOptional()
  @IsIn(Object.values(Transmission))
  transmission?: Transmission;

  @IsOptional()
  @IsIn(CAR_SORT_FIELDS)
  sort?: CarSortField;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc';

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
