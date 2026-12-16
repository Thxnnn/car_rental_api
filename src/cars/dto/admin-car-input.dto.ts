import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsISO4217CurrencyCode,
  IsOptional,
  IsString,
  IsTimeZone,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  CarStatus,
  FuelType,
  Transmission,
} from '../../generated/prisma/enums.js';

// เพดานเรท: 100,000,000 หน่วยย่อย = 1,000,000.00 ต่อวัน/ชม.
// กันยอดรวมการจอง (days × dailyRate) ล้น integer ของ Postgres
export const MAX_RATE = 100_000_000;
export const MAX_OPTIONS = 30;
export const MAX_COUNTRIES = 50;

/** ตัดช่องว่างหัวท้าย */
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** ตัดช่องว่างหัวท้าย · ค่าว่างนับเป็น null (ใช้ล้างคำอธิบาย) */
const trimToNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  return value.trim() || null;
};

export class CarOptionInputDto {
  /** @example กล้องถอยหลัง */
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  labelTh: string;

  /** @example Rear camera */
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  labelEn: string;
}

// POST /admin/cars
export class CreateCarDto {
  /** @example Toyota */
  @Transform(trim)
  @IsString()
  @Length(1, 50)
  brand: string;

  /** @example Yaris */
  @Transform(trim)
  @IsString()
  @Length(1, 50)
  model: string;

  /** @example 2024 */
  @IsInt()
  @Min(1980)
  @Max(2100)
  year: number;

  /** @example 5 */
  @IsInt()
  @Min(1)
  @Max(50)
  seats: number;

  @ApiProperty({ enum: Transmission, enumName: 'Transmission' })
  @IsIn(Object.values(Transmission))
  transmission: Transmission;

  @ApiProperty({ enum: FuelType, enumName: 'FuelType' })
  @IsIn(Object.values(FuelType))
  fuelType: FuelType;

  /**
   * ค่าเช่ารายชั่วโมง หน่วยย่อย (สตางค์/cent) · 10000 = 100.00 บาท
   * @example 10000
   */
  @IsInt()
  @Min(1)
  @Max(MAX_RATE)
  hourlyRate: number;

  /**
   * ค่าเช่ารายวัน หน่วยย่อย
   * @example 150000
   */
  @IsInt()
  @Min(1)
  @Max(MAX_RATE)
  dailyRate: number;

  /**
   * ISO 4217 (รับตัวเล็กได้ แปลงเป็นตัวใหญ่ให้)
   * @example THB
   */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsISO4217CurrencyCode()
  currency: string;

  /**
   * IANA timezone · ใช้คิดราคาและกฎเวลาของการจองรถคันนี้
   * @example Asia/Bangkok
   */
  @Transform(trim)
  @IsTimeZone()
  timezone: string;

  /** ไม่ใส่ตอนสร้าง = available */
  @ApiPropertyOptional({ enum: CarStatus, enumName: 'CarStatus' })
  @IsOptional()
  @IsIn(Object.values(CarStatus))
  status?: CarStatus;

  /**
   * ไม่บังคับ · ค่าว่างหรือ null = ไม่มีคำอธิบาย
   * @example รถใหม่ ประหยัดน้ำมัน
   */
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(2000)
  descriptionTh?: string | null;

  /** @example New car, fuel efficient */
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(2000)
  descriptionEn?: string | null;

  /**
   * id ประเทศที่ขับไปได้ (จาก GET /countries) · ไม่ใส่ = ยังไม่มี
   * @example [1, 2]
   */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_COUNTRIES)
  @ArrayUnique()
  @IsInt({ each: true })
  countryIds?: number[];

  /** option ของรถ · ไม่ใส่ = ยังไม่มี */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_OPTIONS)
  @ValidateNested({ each: true })
  @Type(() => CarOptionInputDto)
  options?: CarOptionInputDto[];
}

// PATCH /admin/cars/:id · ส่งเฉพาะ field ที่จะแก้
// ประเทศและ option แก้ผ่าน PUT /admin/cars/:id/countries และ /options
export class UpdateCarDto extends PartialType(
  OmitType(CreateCarDto, ['countryIds', 'options'] as const),
) {}

// PUT /admin/cars/:id/countries
export class SetCarCountriesDto {
  /**
   * ตั้งใหม่ทั้งชุด · [] = ล้างทั้งหมด
   * @example [1, 2]
   */
  @IsArray()
  @ArrayMaxSize(MAX_COUNTRIES)
  @ArrayUnique()
  @IsInt({ each: true })
  countryIds: number[];
}

// PUT /admin/cars/:id/options
export class SetCarOptionsDto {
  /** ตั้งใหม่ทั้งชุด · [] = ล้างทั้งหมด */
  @IsArray()
  @ArrayMaxSize(MAX_OPTIONS)
  @ValidateNested({ each: true })
  @Type(() => CarOptionInputDto)
  options: CarOptionInputDto[];
}

// GET /admin/cars?search=&status=&page=&limit=
export class ListAdminCarsQueryDto {
  /** ค้นหาจากยี่ห้อ / รุ่น / ปี · หลายคำ = ทุกคำต้องเจอ */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value.trim().replace(/\s+/g, ' ') || undefined
      : value,
  )
  @IsString()
  @MaxLength(100)
  search?: string;

  /** ไม่ใส่ = ทุกสถานะ */
  @ApiPropertyOptional({ enum: CarStatus, enumName: 'CarStatus' })
  @IsOptional()
  @IsIn(Object.values(CarStatus))
  status?: CarStatus;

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
