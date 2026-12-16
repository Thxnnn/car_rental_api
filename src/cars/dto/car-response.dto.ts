import { ApiProperty } from '@nestjs/swagger';
import { FuelType, Transmission } from '../../generated/prisma/enums.js';

// รูปแบบข้อมูลที่ API ส่งออก (ไม่ส่ง row จาก DB ตรง ๆ)
// เป็น class (ไม่ใช่ interface) เพื่อให้ Swagger อ่าน field ได้

export class CarListItemDto {
  id: string;
  /** @example Toyota */
  brand: string;
  /** @example Yaris Ativ */
  model: string;
  /** @example 2024 */
  year: number;
  /** @example 5 */
  seats: number;
  @ApiProperty({ enum: Transmission, enumName: 'Transmission' })
  transmission: Transmission;
  @ApiProperty({ enum: FuelType, enumName: 'FuelType' })
  fuelType: FuelType;
  /** @example 15000 */
  hourlyRate: number;
  /** @example 120000 */
  dailyRate: number;
  /**
   * ISO 4217
   * @example THB
   */
  currency: string;
  /** @example Asia/Bangkok */
  timezone: string;
  /** @example /uploads/cars/yaris.jpg */
  coverImage: string | null;
  /** @example ["LA","MY","TH"] */
  countries: string[];
}

export class CarOptionDto {
  id: string;
  /** @example กล้องถอยหลัง */
  labelTh: string;
  /** @example Rear camera */
  labelEn: string;
}

export class CarImageDto {
  id: string;
  /** @example /uploads/cars/yaris.jpg */
  path: string;
  isCover: boolean;
  sortOrder: number;
}

export class CarDetailDto extends CarListItemDto {
  descriptionTh: string | null;
  descriptionEn: string | null;
  options: CarOptionDto[];
  images: CarImageDto[];
}

export class PageMetaDto {
  /** @example 1 */
  page: number;
  /** @example 20 */
  limit: number;
  /** @example 2 */
  total: number;
}

export interface PaginatedDto<T> {
  data: T[];
  meta: PageMetaDto;
}

export class CarListResponseDto implements PaginatedDto<CarListItemDto> {
  data: CarListItemDto[];
  meta: PageMetaDto;
}
