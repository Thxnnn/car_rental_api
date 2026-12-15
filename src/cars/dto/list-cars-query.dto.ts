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
  /** ค้นหาจากยี่ห้อ / รุ่น / ปี (ไม่สนตัวพิมพ์เล็กใหญ่) · หลายคำ = ทุกคำต้องเจอ เช่น "toyo yaris 2024" · ปีต้องพิมพ์ครบ 4 หลัก */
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

  /** ISO 3166-1 alpha-2 เช่น TH (รับตัวเล็กได้ แปลงเป็นตัวใหญ่ให้) */
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z]{2}$/, { message: 'country must be a 2-letter ISO code' })
  country?: string;

  /** ราคารายวันขั้นต่ำ (หน่วยย่อย) */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minPrice?: number;

  /** ราคารายวันสูงสุด (หน่วยย่อย) */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxPrice?: number;

  /** จำนวนที่นั่งขั้นต่ำ */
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
