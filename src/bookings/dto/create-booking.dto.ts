import { Transform, Type } from 'class-transformer';
import {
  IsDefined,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { RegisterDto } from '../../auth/dto/auth.dto.js';
import { QuoteBookingDto } from './quote-booking.dto.js';

/** POST /bookings · ราคาไม่รับจาก FE (server คำนวณใหม่เสมอ) */
export class CreateBookingDto extends QuoteBookingDto {
  /**
   * ประเทศปลายทาง ISO 3166-1 alpha-2 · ต้องเป็นประเทศที่รถคันนี้ขับไปได้ (ดู countries ของรถ)
   * @example TH
   */
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z]{2}$/, {
    message: 'destinationCountry must be a 2-letter ISO code',
  })
  destinationCountry: string;

  /**
   * หมายเหตุถึงแอดมิน (ไม่บังคับ) · ช่องว่างล้วนถือว่าไม่ได้ส่ง
   * @example ขอเบาะเด็ก
   */
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString()
  @MaxLength(1000)
  customerNote?: string;
}

/** POST /bookings/with-registration · ข้อมูลจอง + ข้อมูลสมัครใน account */
export class CreateBookingWithRegistrationDto extends CreateBookingDto {
  /** ข้อมูลสมัครสมาชิก (กฎเดียวกับ POST /auth/register) */
  @IsDefined()
  @ValidateNested()
  @Type(() => RegisterDto)
  account: RegisterDto;
}
