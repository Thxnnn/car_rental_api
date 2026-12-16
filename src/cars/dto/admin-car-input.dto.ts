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

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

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

  /** @example 10000 */
  @IsInt()
  @Min(1)
  @Max(MAX_RATE)
  hourlyRate: number;

  /** @example 150000 */
  @IsInt()
  @Min(1)
  @Max(MAX_RATE)
  dailyRate: number;

  /** @example THB */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsISO4217CurrencyCode()
  currency: string;

  /** @example Asia/Bangkok */
  @Transform(trim)
  @IsTimeZone()
  timezone: string;

  @ApiPropertyOptional({ enum: CarStatus, enumName: 'CarStatus' })
  @IsOptional()
  @IsIn(Object.values(CarStatus))
  status?: CarStatus;

  /** @example รถใหม่ ประหยัดน้ำมัน */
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

  /** @example [1, 2] */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_COUNTRIES)
  @ArrayUnique()
  @IsInt({ each: true })
  countryIds?: number[];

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
  /** @example [1, 2] */
  @IsArray()
  @ArrayMaxSize(MAX_COUNTRIES)
  @ArrayUnique()
  @IsInt({ each: true })
  countryIds: number[];
}

// PUT /admin/cars/:id/options
export class SetCarOptionsDto {
  @IsArray()
  @ArrayMaxSize(MAX_OPTIONS)
  @ValidateNested({ each: true })
  @Type(() => CarOptionInputDto)
  options: CarOptionInputDto[];
}

// GET /admin/cars?search=&status=&page=&limit=
export class ListAdminCarsQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value.trim().replace(/\s+/g, ' ') || undefined
      : value,
  )
  @IsString()
  @MaxLength(100)
  search?: string;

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
