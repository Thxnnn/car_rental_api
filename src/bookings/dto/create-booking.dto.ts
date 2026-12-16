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

export class CreateBookingDto extends QuoteBookingDto {
  /** @example TH */
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z]{2}$/, {
    message: 'destinationCountry must be a 2-letter ISO code',
  })
  destinationCountry: string;

  /** @example ขอเบาะเด็ก */
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString()
  @MaxLength(1000)
  customerNote?: string;
}

export class CreateBookingWithRegistrationDto extends CreateBookingDto {
  @IsDefined()
  @ValidateNested()
  @Type(() => RegisterDto)
  account: RegisterDto;
}
