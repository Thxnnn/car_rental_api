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
  @ApiOkResponse({ type: CarListResponseDto })
  @ApiBadRequestResponse()
  findAll(@Query() query: ListCarsQueryDto): Promise<CarListResponseDto> {
    return this.cars.findAll(query);
  }

  // id ที่ไม่ใช่ uuid ตอบ 404 แบบเดียวกับหารถไม่เจอ
  @Get(':id')
  @ApiOkResponse({ type: CarDetailDto })
  @ApiNotFoundResponse()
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
