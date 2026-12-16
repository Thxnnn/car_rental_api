import { ApiProperty } from '@nestjs/swagger';
import { CarStatus } from '../../generated/prisma/enums.js';
import {
  CarDetailDto,
  CarListItemDto,
  PageMetaDto,
  type PaginatedDto,
} from './car-response.dto.js';

// หลังบ้านเห็นรถทุกสถานะ จึงมี status และข้อมูลที่หน้า public ไม่ส่ง

export class AdminCarListItemDto extends CarListItemDto {
  @ApiProperty({ enum: CarStatus, enumName: 'CarStatus' })
  status: CarStatus;
  /** @example 3 */
  bookingCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export class AdminCarListResponseDto implements PaginatedDto<AdminCarListItemDto> {
  data: AdminCarListItemDto[];
  meta: PageMetaDto;
}

export class AdminCarDetailDto extends CarDetailDto {
  @ApiProperty({ enum: CarStatus, enumName: 'CarStatus' })
  status: CarStatus;
  /** @example [1, 2] */
  countryIds: number[];
  /** @example 3 */
  bookingCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export class DeleteCarResultDto {
  id: string;
  @ApiProperty({ enum: ['deleted', 'deactivated'] })
  result: 'deleted' | 'deactivated';
}
