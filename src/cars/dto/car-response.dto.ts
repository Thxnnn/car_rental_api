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
  /**
   * ค่าเช่ารายชั่วโมง หน่วยย่อย (สตางค์/cent) · 15000 = 150.00 บาท
   * @example 15000
   */
  hourlyRate: number;
  /**
   * ค่าเช่ารายวัน หน่วยย่อย
   * @example 120000
   */
  dailyRate: number;
  /**
   * ISO 4217
   * @example THB
   */
  currency: string;
  /**
   * IANA timezone ของรถ · ใช้แสดงเวลาและคิดราคา
   * @example Asia/Bangkok
   */
  timezone: string;
  /**
   * path รูปปก · null ถ้ายังไม่มีรูป
   * @example /uploads/cars/yaris.jpg
   */
  coverImage: string | null;
  /**
   * รหัสประเทศที่รถคันนี้ขับไปได้
   * @example ["LA","MY","TH"]
   */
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
  /**
   * จำนวนทั้งหมด (ทุกหน้า)
   * @example 2
   */
  total: number;
}

/** รูปแบบรายการแบบแบ่งหน้า (ใช้เป็น type ใน service) */
export interface PaginatedDto<T> {
  data: T[];
  meta: PageMetaDto;
}

export class CarListResponseDto implements PaginatedDto<CarListItemDto> {
  data: CarListItemDto[];
  meta: PageMetaDto;
}
