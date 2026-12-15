import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CarsService } from './cars.service.js';
import { CarDetailDto, CarListResponseDto } from './dto/car-response.dto.js';
import { ListCarsQueryDto } from './dto/list-cars-query.dto.js';

@ApiTags('Cars')
@Public()
@Controller('cars')
export class CarsController {
  constructor(private readonly cars: CarsService) {}

  @Get()
  @ApiOperation({ summary: 'รายการรถที่เปิดให้เช่า + filter / sort / แบ่งหน้า' })
  @ApiOkResponse({ type: CarListResponseDto })
  @ApiBadRequestResponse({ description: 'query ผิด เช่น country ไม่ใช่ 2 ตัวอักษร' })
  findAll(@Query() query: ListCarsQueryDto): Promise<CarListResponseDto> {
    return this.cars.findAll(query);
  }

  // id ที่ไม่ใช่ uuid ตอบ 404 แบบเดียวกับหารถไม่เจอ
  @Get(':id')
  @ApiOperation({ summary: 'รายละเอียดรถ (option, รูป, เรท, ประเทศ)' })
  @ApiOkResponse({ type: CarDetailDto })
  @ApiNotFoundResponse({ description: 'ไม่มีรถคันนี้ หรือรถปิดให้เช่า' })
  findOne(
    @Param(
      'id',
      new ParseUUIDPipe({
        exceptionFactory: () => new NotFoundException('Car not found'),
      }),
    )
    id: string,
  ): Promise<CarDetailDto> {
    return this.cars.findOne(id);
  }
}
